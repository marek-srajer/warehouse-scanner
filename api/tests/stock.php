<?php
// Stock logic tests (movements, roles, products, CSV), loaded by api/tests.php
return function () {
    $dir = sys_get_temp_dir() . '/skl-stock-' . bin2hex(random_bytes(4));
    mkdir($dir);
    $id = Sandbox::create('cs', $dir);
    $db = Sandbox::open($id, $dir);
    $clerk = Auth::actor($db, 'clerk');
    $mgr = Auth::actor($db, 'manager');
    $p = Stock::products($db, null, false)[0];
    $pid = $p['id'];
    $qty = $p['qty'];

    $r = Stock::move($db, $clerk, ['product_id' => $pid, 'type' => 'in', 'qty' => 10]);
    same([$r['before'], $r['after'], $r['product']['qty']], [$qty, $qty + 10, $qty + 10], 'receipt adds');
    $r = Stock::move($db, $clerk, ['product_id' => $pid, 'type' => 'out', 'qty' => 4, 'note' => ' Z-1 ']);
    same($r['after'], $qty + 6, 'issue subtracts');
    $last = Stock::movements($db, ['product_id' => $pid], 1)[0];
    same([$last['type'], $last['delta'], $last['before'], $last['after'], $last['note'], $last['user']], ['out', -4, $qty + 10, $qty + 6, 'Z-1', $clerk['name']], 'movement is recorded');

    // issue below zero is refused and changes nothing
    $now = $qty + 6;
    expectErr(fn() => Stock::move($db, $clerk, ['product_id' => $pid, 'type' => 'out', 'qty' => $now + 1]), 409, 'insufficient', (string)$now, 'issue below zero refused, field carries stock');
    $r = Stock::move($db, $clerk, ['product_id' => $pid, 'type' => 'out', 'qty' => $now]);
    same($r['after'], 0, 'issue to exactly zero is fine');
    expectErr(fn() => Stock::move($db, $clerk, ['product_id' => $pid, 'type' => 'out', 'qty' => 1]), 409, 'insufficient', '0', 'issue from zero refused');
    same((int)$db->query("SELECT qty FROM products WHERE id = $pid")->fetchColumn(), 0, 'stock unchanged after refusal');
    $n = (int)$db->query("SELECT COUNT(*) FROM movements WHERE product_id = $pid")->fetchColumn();
    expectErr(fn() => Stock::move($db, $clerk, ['product_id' => $pid, 'type' => 'out', 'qty' => 1]), 409, 'insufficient', null, 'again');
    same((int)$db->query("SELECT COUNT(*) FROM movements WHERE product_id = $pid")->fetchColumn(), $n, 'no movement written on refusal');

    // stocktake
    $r = Stock::move($db, $clerk, ['product_id' => $pid, 'type' => 'count', 'qty' => 37]);
    same([$r['before'], $r['after']], [0, 37], 'stocktake sets the count');
    same(Stock::movements($db, ['product_id' => $pid], 1)[0]['delta'], 37, 'stocktake delta');
    same(Stock::move($db, $clerk, ['product_id' => $pid, 'type' => 'count', 'qty' => 0])['after'], 0, 'stocktake can set zero');

    // validation
    foreach ([['type' => 'in', 'qty' => 0], ['type' => 'in', 'qty' => -1], ['type' => 'in', 'qty' => 1.5], ['type' => 'in', 'qty' => '5'],
              ['type' => 'in', 'qty' => 2000000], ['type' => 'count', 'qty' => -1], ['type' => 'nope', 'qty' => 1], ['type' => 'in']] as $bad) {
        expectErr(fn() => Stock::move($db, $clerk, ['product_id' => $pid] + $bad), 422, 'invalid', null, 'invalid ' . json_encode($bad));
    }
    expectErr(fn() => Stock::move($db, $clerk, ['product_id' => 99999, 'type' => 'in', 'qty' => 1]), 404, 'not_found', null, 'unknown product');
    expectErr(fn() => Stock::move($db, $clerk, ['product_id' => $pid, 'type' => 'in', 'qty' => 1, 'note' => str_repeat('x', 121)]), 422, 'too_long', 'note', 'long note');

    // lookup by code
    same(Stock::byEan($db, $p['ean'])['id'], $pid, 'lookup by EAN');
    expectErr(fn() => Stock::byEan($db, '8590000000000'), 404, 'unknown_code', null, 'unknown EAN');
    expectErr(fn() => Stock::byEan($db, 'abc'), 404, 'unknown_code', null, 'garbage code');

    // roles
    $newP = ['ean' => '5901234123457', 'name' => 'Test', 'unit' => 'ks', 'location' => 'B-3', 'min_qty' => 5];
    expectErr(fn() => Stock::create($db, $clerk, $newP), 403, 'forbidden', null, 'clerk cannot create');
    expectErr(fn() => Stock::update($db, $clerk, $pid, $newP), 403, 'forbidden', null, 'clerk cannot edit');
    expectErr(fn() => Stock::delete($db, $clerk, $pid), 403, 'forbidden', null, 'clerk cannot delete');
    expectErr(fn() => Stock::dashboard($db, $clerk), 403, 'forbidden', null, 'clerk has no overview');
    expectErr(fn() => Stock::csv($db, $clerk, [], 'cs'), 403, 'forbidden', null, 'clerk cannot export');

    // product validation, create, edit, delete, retire
    foreach ([['ean', ['ean' => '5901234123458']], ['ean', ['ean' => '123']], ['name', ['name' => ' ']], ['unit', ['unit' => 'kg']],
              ['location', ['location' => 'E-1']], ['location', ['location' => 'A-6']], ['min_qty', ['min_qty' => -1]], ['min_qty', ['min_qty' => '3']]] as [$f, $o]) {
        expectErr(fn() => Stock::create($db, $mgr, $o + $newP), 422, null, $f, "invalid $f");
    }
    expectErr(fn() => Stock::create($db, $mgr, ['ean' => $p['ean']] + $newP), 409, 'ean_taken', 'ean', 'duplicate EAN');
    $nid = Stock::create($db, $mgr, $newP);
    same(Stock::get($db, $nid)['qty'], 0, 'new product starts at zero');
    Stock::update($db, $mgr, $nid, ['name' => 'Renamed', 'min_qty' => 9] + $newP);
    same(Stock::get($db, $nid)['name'], 'Renamed', 'edited');
    expectErr(fn() => Stock::update($db, $mgr, $nid, ['ean' => $p['ean']] + $newP), 409, 'ean_taken', 'ean', 'edit to a taken EAN');
    Stock::update($db, $mgr, $nid, $newP); // keeping its own EAN is fine
    Stock::delete($db, $mgr, $nid);
    expectErr(fn() => Stock::get($db, $nid), 404, 'not_found', null, 'deleted');
    expectErr(fn() => Stock::delete($db, $mgr, $pid), 409, 'has_movements', null, 'product with movements cannot be deleted');
    $nid = Stock::create($db, $mgr, $newP);
    Stock::move($db, $clerk, ['product_id' => $nid, 'type' => 'in', 'qty' => 3]);
    Stock::retire($db, $mgr, $nid);
    expectErr(fn() => Stock::move($db, $clerk, ['product_id' => $nid, 'type' => 'in', 'qty' => 1]), 409, 'retired', null, 'retired product takes no movements');
    check(!in_array($nid, array_column(Stock::products($db, null, false), 'id'), true), 'retired product leaves the list');
    check(Stock::get($db, $nid)['active'] === false, 'retired product is still readable');

    // search and filter
    same(count(Stock::products($db, 'CYKY', false)), 3, 'search by name');
    same(count(Stock::products($db, $p['ean'], false)), 1, 'search by code');
    same(count(Stock::products($db, 'D-1', false)), 1, 'search by location');
    same(count(Stock::products($db, '100%', false)), 0, 'percent sign is literal');
    foreach (Stock::products($db, null, true) as $x) check($x['low'] && $x['qty'] < $x['min_qty'], 'low filter');

    // overview
    $d = Stock::dashboard($db, $mgr);
    same($d['items'], 24, 'overview item count');
    same($d['low'], count($d['reorder']), 'overview low count');
    $miss = array_column($d['reorder'], 'missing');
    $sorted = $miss;
    rsort($sorted);
    same($miss, $sorted, 'reorder sorted by missing amount');
    check($d['today'] >= 0, 'today count');

    // movement filters
    same(count(Stock::movements($db, ['type' => 'count'])) > 0, true, 'type filter');
    foreach (Stock::movements($db, ['type' => 'in']) as $m) check($m['type'] === 'in', 'only receipts');
    expectErr(fn() => Stock::movements($db, ['type' => 'zzz']), 422, 'invalid', 'type', 'bad type filter');
    expectErr(fn() => Stock::movements($db, ['day' => 'yesterday']), 422, 'invalid', 'day', 'bad day filter');
    same(count(Stock::movements($db, ['day' => date('Y-m-d', time() + 5 * 86400)])), 0, 'no movements in the future');
    check(count(Stock::movements($db, ['day' => date('Y-m-d')])) >= 3, 'movements of today from this test');

    // CSV
    foreach (['cs', 'en'] as $lang) {
        $csv = Stock::csv($db, $mgr, [], $lang);
        check(str_starts_with($csv, "\xEF\xBB\xBF"), "csv $lang has BOM");
        $lines = explode("\r\n", rtrim($csv));
        check(count($lines) > 30, "csv $lang has rows");
        same(count(str_getcsv($lines[1], ';', '"', '')), 10, "csv $lang row has 10 columns");
    }
    check(str_contains(Stock::csv($db, $mgr, [], 'cs'), 'Příjem') && str_contains(Stock::csv($db, $mgr, [], 'en'), 'Receipt'), 'csv follows the language');
    $db->prepare('UPDATE movements SET note = ? WHERE id = (SELECT MAX(id) FROM movements)')->execute(['=HYPERLINK("x")']);
    check(str_contains(Stock::csv($db, $mgr, [], 'cs'), '"\'=HYPERLINK(""x"")"'), 'csv guards formulas');

    // concurrent issues cannot go below zero: two connections, stock 5, two issues of 3
    $db->exec("UPDATE products SET qty = 5 WHERE id = $pid");
    $db2 = Sandbox::open($id, $dir);
    $a = Stock::move($db, $clerk, ['product_id' => $pid, 'type' => 'out', 'qty' => 3]);
    expectErr(fn() => Stock::move($db2, $clerk, ['product_id' => $pid, 'type' => 'out', 'qty' => 3]), 409, 'insufficient', '2', 'second issue sees the new stock');
    same($a['after'], 2, 'first issue wins');

    array_map('unlink', glob("$dir/{*,.cleanup}", GLOB_BRACE) ?: []);
    rmdir($dir);
};

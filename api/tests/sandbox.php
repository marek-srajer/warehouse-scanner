<?php
// Sandbox and seed tests, loaded by api/tests.php
return function () {
    $dir = sys_get_temp_dir() . '/skl-test-' . bin2hex(random_bytes(4));
    mkdir($dir);

    // EAN-13 check digit
    same(Stock::checkDigit('590123412345'), '7', 'check digit 5901234123457');
    same(Stock::checkDigit('400638133393'), '1', 'check digit 4006381333931');
    check(Stock::validEan('5901234123457') && !Stock::validEan('5901234123458') && !Stock::validEan('590123412345'), 'validEan');

    $id = Sandbox::create('cs', $dir);
    check(Sandbox::validId($id) && is_file("$dir/sb-$id.sqlite"), 'copy created');
    $db = Sandbox::open($id, $dir);
    check($db instanceof PDO, 'open returns PDO');
    same((int)$db->query('SELECT COUNT(*) FROM products')->fetchColumn(), 24, '24 products');
    foreach ($db->query('SELECT ean FROM products')->fetchAll(PDO::FETCH_COLUMN) as $e) {
        if (!Stock::validEan($e) || !str_starts_with($e, '859')) { check(false, "bad seed EAN $e"); break; }
    }
    check(true, 'seed EANs valid');
    $low = (int)$db->query('SELECT COUNT(*) FROM products WHERE qty < min_qty')->fetchColumn();
    check($low >= 4 && $low <= 5, "4-5 products below minimum, got $low");
    $mv = (int)$db->query('SELECT COUNT(*) FROM movements')->fetchColumn();
    check($mv >= 36 && $mv <= 44, "about 40 movements, got $mv");
    check((int)$db->query('SELECT MIN(at) FROM movements')->fetchColumn() > time() - 15 * 86400, 'movements within 14 days');
    check((int)$db->query('SELECT MAX(at) FROM movements')->fetchColumn() <= time(), 'no future movements');
    // stock equals the replay of movements, and every movement chains from the previous stock
    $bad = $db->query('SELECT COUNT(*) FROM products p WHERE qty != COALESCE((SELECT after_qty FROM movements m WHERE m.product_id = p.id ORDER BY at DESC, id DESC LIMIT 1), qty)')->fetchColumn();
    same((int)$bad, 0, 'stock equals last movement');
    same((int)$db->query('SELECT COUNT(*) FROM movements WHERE before_qty + delta != after_qty OR after_qty < 0')->fetchColumn(), 0, 'movements are consistent');

    $en = Sandbox::create('en', $dir);
    same(Sandbox::lang(Sandbox::open($en, $dir)), 'en', 'lang en');
    check(is_file("$dir/template-en.sqlite") && is_file("$dir/template-cs.sqlite"), 'templates built');
    same(Sandbox::open('../x', $dir), null, 'path traversal id rejected');
    same(Sandbox::open('0000000000000000', $dir), null, 'unknown id');

    touch("$dir/sb-$id.sqlite", time() - 90000);
    same(Sandbox::cleanup($dir), 1, 'cleanup deletes idle copy');
    check(!is_file("$dir/sb-$id.sqlite") && is_file("$dir/sb-$en.sqlite"), 'only idle copy gone');

    $ids = [$en];
    for ($i = 0; $i < 3; $i++) $ids[] = Sandbox::create('cs', $dir);
    foreach ($ids as $k => $x) touch("$dir/sb-$x.sqlite", time() - 100 * (4 - $k));
    Sandbox::touch($ids[0], $dir);
    same(Sandbox::cleanup($dir, 86400, 2), 2, 'cap deletes 2');
    $left = array_map('basename', glob("$dir/sb-*.sqlite"));
    $want = ["sb-{$ids[0]}.sqlite", "sb-{$ids[3]}.sqlite"];
    sort($left); sort($want);
    same($left, $want, 'two most recently active remain');

    array_map('unlink', glob("$dir/*"));
    rmdir($dir);
};

<?php
// HTTP tests against a real php -S on 8782 (never 8765), loaded by api/tests.php
return function () {
    $dir = sys_get_temp_dir() . '/skl-http-' . bin2hex(random_bytes(4));
    mkdir($dir);
    $root = dirname(__DIR__, 2);
    $port = 8782;
    $proc = proc_open(['php', '-S', "127.0.0.1:$port", '-t', $root], [1 => ['file', '/dev/null', 'w'], 2 => ['file', '/dev/null', 'w']], $pipes, $root,
        ['SKL_DATA' => $dir, 'PATH' => getenv('PATH')]);
    try {
        for ($i = 0; $i < 50; $i++) { if (@file_get_contents("http://127.0.0.1:$port/api/index.php?r=ping")) break; usleep(100000); }
        $call = function (string $method, string $route, ?array $body = null, array $h = [], string $cookie = '') use ($port) {
            $headers = $h;
            if ($cookie !== '') $headers[] = "Cookie: skl_sb=$cookie";
            if ($body !== null) $headers[] = 'Content-Type: application/json';
            $ctx = stream_context_create(['http' => ['method' => $method, 'header' => implode("\r\n", $headers), 'content' => $body !== null ? json_encode($body) : '', 'ignore_errors' => true]]);
            $txt = file_get_contents("http://127.0.0.1:$port/api/index.php?r=" . $route, false, $ctx);
            $hdr = http_get_last_response_headers(); // PHP 8.4+, only the test runner needs it
            $status = (int)substr($hdr[0], 9, 3);
            $set = '';
            foreach ($hdr as $line) if (stripos($line, 'Set-Cookie: skl_sb=') === 0) $set = $line;
            return [$status, json_decode((string)$txt, true) ?? $txt, $set, $hdr];
        };
        $X = ['X-Sklad: 1'];
        $start = function (string $role, string $lang = 'cs') use ($call, $X) {
            [, , $set] = $call('POST', 'session/start', ['role' => $role, 'lang' => $lang], $X);
            preg_match('/skl_sb=([0-9a-f]{16})/', $set, $m);
            return $m[1] ?? '';
        };

        same($call('GET', 'ping')[1], ['ok' => true], 'ping');
        same($call('POST', 'session/start', ['role' => 'clerk'])[0], 403, 'write without X-Sklad');
        same($call('POST', 'session/start', ['role' => 'clerk'], ['X-Sklad: 1', 'Origin: https://evil.example'])[0], 403, 'foreign Origin');
        same($call('GET', 'products')[0], 401, 'no session');
        same($call('POST', 'session/start', ['role' => 'admin'], $X)[0], 422, 'unknown role');

        [$st, $b, $set, $hdr] = $call('POST', 'session/start', ['role' => 'clerk', 'lang' => 'cs'], ['X-Sklad: 1', 'Origin: http://127.0.0.1:' . $port]);
        same($st, 200, 'start clerk');
        check(str_contains($set, 'HttpOnly') && str_contains($set, 'SameSite=Lax') && !str_contains($set, 'Secure'), "cookie flags over http: $set");
        check(in_array('X-Robots-Tag: noindex, nofollow', $hdr, true), 'noindex header');
        preg_match('/skl_sb=([0-9a-f]{16})/', $set, $m);
        $clerk = $m[1] ?? '';
        same(strlen($clerk), 16, 'cookie id');
        same($b['user']['name'], 'Tomáš Bureš', 'clerk name');

        [$st, $list] = $call('GET', 'products', null, [], $clerk);
        same([$st, count($list)], [200, 24], 'clerk lists 24');
        $p = $list[0];

        // movements over HTTP
        same($call('POST', 'movements', ['product_id' => $p['id'], 'type' => 'in', 'qty' => 5])[0], 403, 'movement without header');
        [$st, $r] = $call('POST', 'movements', ['product_id' => $p['id'], 'type' => 'in', 'qty' => 5], $X, $clerk);
        same([$st, $r['after']], [200, $p['qty'] + 5], 'receipt over HTTP');
        [$st, $r] = $call('POST', 'movements', ['product_id' => $p['id'], 'type' => 'out', 'qty' => 999999], $X, $clerk);
        same([$st, $r['error'], $r['field']], [409, 'insufficient', (string)($p['qty'] + 5)], 'issue below zero refused with stock');
        [$st, $r] = $call('POST', 'movements', ['product_id' => $p['id'], 'type' => 'in', 'qty' => 'x'], $X, $clerk);
        same([$st, $r['field']], [422, 'qty'], '422 carries the field');
        same($call('GET', "products/ean/{$p['ean']}", null, [], $clerk)[1]['id'], $p['id'], 'lookup by code');
        same($call('GET', 'products/ean/8590000000000', null, [], $clerk)[0], 404, 'unknown code is 404');

        // clerk limits
        same($call('POST', 'products', ['ean' => '5901234123457', 'name' => 'x', 'unit' => 'ks', 'location' => 'A-1', 'min_qty' => 1], $X, $clerk)[0], 403, 'clerk cannot create product');
        same($call('DELETE', "products/{$p['id']}", null, $X, $clerk)[0], 403, 'clerk cannot delete');
        same($call('GET', 'dashboard', null, [], $clerk)[0], 403, 'clerk has no overview');
        same($call('GET', 'export', null, [], $clerk)[0], 403, 'clerk cannot export');

        // manager in the same copy
        [, $b, $set] = $call('POST', 'session/start', ['role' => 'manager', 'lang' => 'cs'], $X, $clerk);
        same([$b['user']['name'], str_contains($set, "skl_sb=$clerk")], ['Ilona Vrbová', true], 'role switch keeps the copy');
        same($call('GET', 'session', null, [], $clerk)[1]['role'], 'manager', 'session role is manager');
        [$st, $b] = $call('POST', 'products', ['ean' => '5901234123457', 'name' => 'Nové zboží', 'unit' => 'ks', 'location' => 'A-1', 'min_qty' => 1], $X, $clerk);
        same($st, 200, 'manager creates product');
        $nid = $b['id'];
        same($call('POST', 'products', ['ean' => '5901234123457', 'name' => 'x', 'unit' => 'ks', 'location' => 'A-1', 'min_qty' => 1], $X, $clerk)[0], 409, 'duplicate code');
        same($call('DELETE', "products/$nid", null, $X, $clerk)[0], 200, 'manager deletes unused product');
        same($call('DELETE', "products/{$p['id']}", null, $X, $clerk)[0], 409, 'product with movements is not deleted');
        same($call('POST', "products/{$p['id']}/retire", [], $X, $clerk)[0], 200, 'retire');
        [$st, $d] = $call('GET', 'dashboard', null, [], $clerk);
        same([$st, $d['items']], [200, 23], 'overview counts active items');
        [$st, $csv, , $h] = $call('GET', 'export&lang=en', null, [], $clerk);
        check($st === 200 && is_string($csv) && str_starts_with($csv, "\xEF\xBB\xBFDate;Type;"), 'csv export in English');
        check(count(array_filter($h, fn($l) => stripos($l, 'Content-Type: text/csv') === 0)) === 1, 'csv content type');

        // codes: with and without a session, in both languages
        $codes = $call('GET', 'codes&lang=en')[1];
        same([count($codes), $codes[0]['name'] !== ''], [24, true], 'codes without a session');
        check(preg_match('/Cable|Circuit|Socket|LED|Device|Junction|Distribution|RCD|WAGO|Switch|Double|Single|Surface|Installation|Insulating/', json_encode($codes)) === 1, 'codes in English');
        same(count($call('GET', 'codes', null, [], $clerk)[1]), 23, 'codes from the visitor copy (retired product left)');

        // a second visitor does not see the first one's changes
        $other = $start('clerk', 'en');
        same(count($call('GET', 'products', null, [], $other)[1]), 24, 'second copy is untouched');
        same($call('GET', 'session', null, [], $other)[1]['lang'], 'en', 'copy language follows the visitor');

        same($call('POST', 'session/reset', ['lang' => 'cs'], $X, $clerk)[0], 200, 'reset');
        same($call('GET', 'session', null, [], $clerk)[1]['role'], null, 'old copy gone after reset');
    } finally {
        proc_terminate($proc);
        proc_close($proc);
        array_map('unlink', glob("$dir/{*,.cleanup}", GLOB_BRACE) ?: []);
        @rmdir($dir);
    }
};

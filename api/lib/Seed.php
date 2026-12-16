<?php
declare(strict_types=1);

/** Builds the clean template database: 24 products with valid EAN-13 codes and about 40 movements over 14 days. */
final class Seed
{
    /** Units are stored as cs codes ("ks", "m", "bal") whatever the language; the UI translates them. */
    private const UNIT = ['pc' => 'ks', 'pack' => 'bal'];

    public static function ean(int $i): string
    {
        $d = sprintf('859%09d', 123400 + $i * 7919); // prefix 859 + invented number
        return $d . Stock::checkDigit($d);
    }

    /** [minutes ago, product index, type, amount, user index], deterministic, oldest first. */
    private static function moves(): array
    {
        $out = [];
        for ($k = 0; $k < 40; $k++) {
            $p = ($k * 7 + 3) % 24;
            $type = $k % 5 === 0 ? 'in' : ($k % 13 === 12 ? 'count' : 'out');
            $amount = match ($type) { 'in' => 30 + ($k * 13) % 40, 'out' => 3 + ($k * 11) % 37, default => 0 }; // percent of starting stock
            $day = 13 - intdiv($k * 14, 40);
            $out[] = [$day * 1440 + (($k * 37) % 400) + 30, $p, $type, $amount, $k % 3 === 0 ? 1 : 0];
        }
        usort($out, fn($a, $b) => $b[0] <=> $a[0]);
        return $out;
    }

    public static function build(string $lang, string $path): void
    {
        $T = require __DIR__ . '/seed-' . ($lang === 'en' ? 'en' : 'cs') . '.php';
        $now = time();
        $db = Db::open($path);
        Db::schema($db);
        $db->beginTransaction();
        $ins = fn(string $sql, array $p) => $db->prepare($sql)->execute($p);
        foreach (['company_name' => 'Elektro Vrba', 'lang' => $lang === 'en' ? 'en' : 'cs', 'created_at' => (string)$now] as $k => $v) {
            $ins('INSERT INTO settings(key,value) VALUES(?,?)', [$k, $v]);
        }
        $ins('INSERT INTO users(id,role,name) VALUES(1,?,?)', ['clerk', $T['users'][0]]);
        $ins('INSERT INTO users(id,role,name) VALUES(2,?,?)', ['manager', $T['users'][1]]);

        $qty = [];
        foreach ($T['products'] as $i => [$name, $unit, $loc, $min, $start]) {
            $unit = self::UNIT[$unit] ?? $unit;
            $ins('INSERT INTO products(id,ean,name,unit,location,min_qty,qty) VALUES(?,?,?,?,?,?,?)', [$i + 1, self::ean($i), $name, $unit, $loc, $min, $start]);
            $qty[$i] = $start;
        }
        foreach (self::moves() as $n => [$ago, $p, $type, $amount, $u]) {
            $before = $qty[$p];
            $start = $T['products'][$p][4];
            $amount = $type === 'count' ? 0 : max(1, intdiv($start * $amount, $type === 'in' ? 100 : 150));
            if ($type === 'out') $amount = min($amount, $before);
            if ($type === 'count') { $after = max(0, $before - (int)($start * 0.03) - 2); $delta = $after - $before; }
            else { $delta = $type === 'in' ? $amount : -$amount; $after = $before + $delta; }
            if ($delta === 0 && $type !== 'count') continue;
            $qty[$p] = $after;
            $note = $type === 'count' ? $T['notes']['count'] : sprintf($T['notes'][$type], 100 + $n);
            $ins('INSERT INTO movements(product_id,user_id,user_name,type,delta,before_qty,after_qty,note,at) VALUES(?,?,?,?,?,?,?,?,?)',
                [$p + 1, $u + 1, $T['users'][$u], $type, $delta, $before, $after, $note, $now - $ago * 60]);
        }
        foreach ($qty as $p => $q) $db->exec("UPDATE products SET qty = $q WHERE id = " . ($p + 1));
        $db->commit();
    }
}

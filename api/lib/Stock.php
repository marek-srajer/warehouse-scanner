<?php
declare(strict_types=1);

final class Stock
{
    private const UNITS = ['ks', 'm', 'bal'];
    private const TYPES = ['in', 'out', 'count'];
    private const MAX_QTY = 1000000;

    public static function checkDigit(string $d12): string
    {
        $s = 0;
        for ($i = 0; $i < 12; $i++) $s += (int)$d12[$i] * ($i % 2 ? 3 : 1);
        return (string)((10 - $s % 10) % 10);
    }

    public static function validEan(string $e): bool
    {
        return (bool)preg_match('/^\d{13}$/', $e) && self::checkDigit(substr($e, 0, 12)) === $e[12];
    }

    private static function product(array $r): array
    {
        return ['id' => (int)$r['id'], 'ean' => $r['ean'], 'name' => $r['name'], 'unit' => $r['unit'], 'location' => $r['location'],
            'min_qty' => (int)$r['min_qty'], 'qty' => (int)$r['qty'], 'active' => (bool)$r['active'], 'low' => (int)$r['qty'] < (int)$r['min_qty']];
    }

    private static function movement(array $r): array
    {
        return ['id' => (int)$r['id'], 'at' => (int)$r['at'], 'type' => $r['type'], 'delta' => (int)$r['delta'], 'before' => (int)$r['before_qty'],
            'after' => (int)$r['after_qty'], 'note' => $r['note'], 'user' => $r['user_name'], 'product_id' => (int)$r['product_id'],
            'product' => $r['pname'] ?? '', 'ean' => $r['ean'] ?? '', 'unit' => $r['unit'] ?? ''];
    }

    public static function products(PDO $db, ?string $q, bool $low): array
    {
        $sql = 'SELECT * FROM products WHERE active = 1';
        $args = [];
        $q = trim((string)$q);
        if ($q !== '') {
            $sql .= " AND (name LIKE ? ESCAPE '\\' OR ean LIKE ? ESCAPE '\\' OR location LIKE ? ESCAPE '\\')";
            $like = '%' . str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $q) . '%';
            array_push($args, $like, $like, $like);
        }
        if ($low) $sql .= ' AND qty < min_qty';
        $st = $db->prepare($sql . ' ORDER BY name COLLATE NOCASE');
        $st->execute($args);
        return array_map([self::class, 'product'], $st->fetchAll());
    }

    private static function row(PDO $db, string $col, $val): array
    {
        $st = $db->prepare("SELECT * FROM products WHERE $col = ?");
        $st->execute([$val]);
        return $st->fetch() ?: throw new HttpError(404, 'not_found');
    }

    public static function get(PDO $db, int $id): array
    {
        $p = self::product(self::row($db, 'id', $id));
        $p['movements'] = self::movements($db, ['product_id' => $id], 15);
        return $p;
    }

    public static function byEan(PDO $db, string $ean): array
    {
        if (!preg_match('/^\d{8,13}$/', $ean)) throw new HttpError(404, 'unknown_code');
        // EAN-8 and EAN-13 only differ by leading zeros in some readers, so try the code as read and zero-padded
        foreach (array_unique([$ean, str_pad($ean, 13, '0', STR_PAD_LEFT)]) as $e) {
            $st = $db->prepare('SELECT id FROM products WHERE ean = ?');
            $st->execute([$e]);
            if ($id = $st->fetchColumn()) return self::get($db, (int)$id);
        }
        throw new HttpError(404, 'unknown_code');
    }

    private static function fields(array $b, ?int $id, PDO $db): array
    {
        $ean = $b['ean'] ?? '';
        if (!is_string($ean) || !self::validEan($ean)) throw new HttpError(422, 'invalid', 'ean');
        $name = self::text($b['name'] ?? null, 80, 'name');
        $unit = $b['unit'] ?? '';
        if (!in_array($unit, self::UNITS, true)) throw new HttpError(422, 'invalid', 'unit');
        $loc = $b['location'] ?? '';
        if (!is_string($loc) || !preg_match('/^[A-D]-[1-5]$/', $loc)) throw new HttpError(422, 'invalid', 'location');
        $min = $b['min_qty'] ?? null;
        if (!is_int($min) || $min < 0 || $min > self::MAX_QTY) throw new HttpError(422, 'invalid', 'min_qty');
        $st = $db->prepare('SELECT 1 FROM products WHERE ean = ? AND id != ?');
        $st->execute([$ean, $id ?? 0]);
        if ($st->fetchColumn()) throw new HttpError(409, 'ean_taken', 'ean');
        return [$ean, $name, $unit, $loc, $min];
    }

    private static function text($v, int $max, string $field): string
    {
        if (!is_string($v) || trim($v) === '') throw new HttpError(422, 'required', $field);
        $v = trim($v);
        if (preg_match_all('/./us', $v) > $max) throw new HttpError(422, 'too_long', $field);
        return $v;
    }

    public static function create(PDO $db, array $actor, array $b): int
    {
        Auth::require($actor, 'manager');
        $f = self::fields($b, null, $db);
        $db->prepare('INSERT INTO products(ean,name,unit,location,min_qty,qty) VALUES(?,?,?,?,?,0)')->execute($f);
        return (int)$db->lastInsertId();
    }

    public static function update(PDO $db, array $actor, int $id, array $b): void
    {
        Auth::require($actor, 'manager');
        self::row($db, 'id', $id);
        $f = self::fields($b, $id, $db);
        $db->prepare('UPDATE products SET ean=?, name=?, unit=?, location=?, min_qty=? WHERE id=' . $id)->execute($f);
    }

    /** Deletes a product that has no movements; with movements it must be retired instead. */
    public static function delete(PDO $db, array $actor, int $id): void
    {
        Auth::require($actor, 'manager');
        self::row($db, 'id', $id);
        $n = $db->prepare('SELECT COUNT(*) FROM movements WHERE product_id = ?');
        $n->execute([$id]);
        if ((int)$n->fetchColumn() > 0) throw new HttpError(409, 'has_movements');
        $db->exec("DELETE FROM products WHERE id = $id");
    }

    public static function retire(PDO $db, array $actor, int $id): void
    {
        Auth::require($actor, 'manager');
        self::row($db, 'id', $id);
        $db->exec("UPDATE products SET active = 0 WHERE id = $id");
    }

    /** One movement, all checks and the new stock inside one write transaction. */
    public static function move(PDO $db, array $actor, array $b): array
    {
        $type = $b['type'] ?? '';
        if (!in_array($type, self::TYPES, true)) throw new HttpError(422, 'invalid', 'type');
        $qty = $b['qty'] ?? null;
        if (!is_int($qty) || $qty > self::MAX_QTY || $qty < ($type === 'count' ? 0 : 1)) throw new HttpError(422, 'invalid', 'qty');
        $pid = $b['product_id'] ?? null;
        if (!is_int($pid)) throw new HttpError(422, 'invalid', 'product_id');
        $note = $b['note'] ?? '';
        if (!is_string($note) || preg_match_all('/./us', trim($note)) > 120) throw new HttpError(422, 'too_long', 'note');
        $note = trim($note);

        $db->exec('BEGIN IMMEDIATE');
        try {
            $p = self::row($db, 'id', $pid);
            if (!(int)$p['active']) throw new HttpError(409, 'retired');
            $before = (int)$p['qty'];
            $after = match ($type) { 'in' => $before + $qty, 'out' => $before - $qty, default => $qty };
            if ($after < 0) throw new HttpError(409, 'insufficient', 'qty');
            $db->prepare('UPDATE products SET qty = ? WHERE id = ?')->execute([$after, $pid]);
            $db->prepare('INSERT INTO movements(product_id,user_id,user_name,type,delta,before_qty,after_qty,note,at) VALUES(?,?,?,?,?,?,?,?,?)')
                ->execute([$pid, $actor['user_id'], $actor['name'], $type, $after - $before, $before, $after, $note, time()]);
            $db->exec('COMMIT');
        } catch (Throwable $e) {
            if ($db->inTransaction()) $db->exec('ROLLBACK');
            // the stock at the time of refusal tells the user what is really there
            if ($e instanceof HttpError && $e->err === 'insufficient') throw new HttpError(409, 'insufficient', (string)$before);
            throw $e;
        }
        return ['product' => self::product(self::row($db, 'id', $pid)), 'before' => $before, 'after' => $after];
    }

    /** Start and end of a local day (Europe/Prague) as timestamps. */
    private static function dayRange(string $day): array
    {
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $day)) throw new HttpError(422, 'invalid', 'day');
        $s = new DateTimeImmutable($day . ' 00:00:00', new DateTimeZone('Europe/Prague'));
        return [$s->getTimestamp(), $s->modify('+1 day')->getTimestamp()];
    }

    public static function movements(PDO $db, array $q, int $limit = 300): array
    {
        $w = [];
        $args = [];
        if (isset($q['product_id'])) { $w[] = 'm.product_id = ?'; $args[] = (int)$q['product_id']; }
        if (($q['type'] ?? '') !== '') {
            if (!in_array($q['type'], self::TYPES, true)) throw new HttpError(422, 'invalid', 'type');
            $w[] = 'm.type = ?'; $args[] = $q['type'];
        }
        if (($q['day'] ?? '') !== '') { [$a, $z] = self::dayRange((string)$q['day']); $w[] = 'm.at >= ? AND m.at < ?'; array_push($args, $a, $z); }
        $st = $db->prepare('SELECT m.*, p.name AS pname, p.ean, p.unit FROM movements m JOIN products p ON p.id = m.product_id'
            . ($w ? ' WHERE ' . implode(' AND ', $w) : '') . ' ORDER BY m.at DESC, m.id DESC LIMIT ' . $limit);
        $st->execute($args);
        return array_map([self::class, 'movement'], $st->fetchAll());
    }

    public static function dashboard(PDO $db, array $actor): array
    {
        Auth::require($actor, 'manager');
        $today = (new DateTimeImmutable('today', new DateTimeZone('Europe/Prague')))->getTimestamp();
        $low = self::products($db, null, true);
        foreach ($low as &$p) $p['missing'] = $p['min_qty'] - $p['qty'];
        unset($p);
        usort($low, fn($a, $b) => $b['missing'] <=> $a['missing']);
        $n = $db->prepare('SELECT COUNT(*) FROM movements WHERE at >= ?');
        $n->execute([$today]);
        return ['items' => (int)$db->query('SELECT COUNT(*) FROM products WHERE active = 1')->fetchColumn(),
            'low' => count($low), 'today' => (int)$n->fetchColumn(), 'reorder' => $low];
    }

    /** Demo codes: every active product, so a visitor without barcodes can scan or print them. */
    public static function codes(PDO $db): array
    {
        return array_map(fn($p) => ['ean' => $p['ean'], 'name' => $p['name'], 'unit' => $p['unit'], 'location' => $p['location']], self::products($db, null, false));
    }

    private const CSV = [
        'cs' => ['head' => ['Datum', 'Typ', 'Zboží', 'Kód', 'Změna', 'Před', 'Po', 'Jednotka', 'Kdo', 'Poznámka'],
                 'type' => ['in' => 'Příjem', 'out' => 'Výdej', 'count' => 'Inventura'], 'date' => 'j. n. Y H:i'],
        'en' => ['head' => ['Date', 'Type', 'Product', 'Code', 'Change', 'Before', 'After', 'Unit', 'By', 'Note'],
                 'type' => ['in' => 'Receipt', 'out' => 'Issue', 'count' => 'Stocktake'], 'date' => 'Y-m-d H:i'],
    ];
    private const UNIT_EN = ['ks' => 'pc', 'm' => 'm', 'bal' => 'pack'];

    private static function cell(string $s): string
    {
        if ($s !== '' && strpos("=+-@\t\r", $s[0]) !== false) $s = "'" . $s; // spreadsheet formula guard
        return '"' . str_replace('"', '""', $s) . '"';
    }

    public static function csv(PDO $db, array $actor, array $q, string $lang): string
    {
        Auth::require($actor, 'manager');
        $c = self::CSV[$lang === 'en' ? 'en' : 'cs'];
        $out = "\xEF\xBB\xBF" . implode(';', $c['head']) . "\r\n";
        foreach (array_reverse(self::movements($db, $q, 5000)) as $m) {
            $unit = $lang === 'en' ? self::UNIT_EN[$m['unit']] ?? $m['unit'] : $m['unit'];
            $out .= implode(';', [date($c['date'], $m['at']), $c['type'][$m['type']], self::cell($m['product']), '"' . $m['ean'] . '"',
                ($m['delta'] > 0 ? '+' : '') . $m['delta'], $m['before'], $m['after'], $unit, self::cell($m['user']), self::cell($m['note'])]) . "\r\n";
        }
        return $out;
    }
}

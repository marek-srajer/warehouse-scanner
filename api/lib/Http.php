<?php
declare(strict_types=1);

final class Http
{
    /**
     * @param array $r method, route, query, body, headers (lower-case names), cookies, host, data_dir
     * @return array status, body, cookie (sandbox id to (re)set, or null)
     */
    public static function handle(array $r): array
    {
        try {
            $out = self::route($r);
            return ['status' => $out[0], 'body' => $out[1], 'cookie' => $out[2] ?? null];
        } catch (HttpError $e) {
            return ['status' => $e->status, 'body' => ['error' => $e->err] + ($e->field !== null ? ['field' => $e->field] : []), 'cookie' => null];
        } catch (Throwable $e) {
            error_log('sklad: ' . $e->getMessage() . ' @' . $e->getFile() . ':' . $e->getLine());
            return ['status' => 500, 'body' => ['error' => 'server'], 'cookie' => null];
        }
    }

    private static function route(array $r): array
    {
        $m = $r['method'];
        $dir = $r['data_dir'];
        $p = array_values(array_filter(explode('/', (string)$r['route']), fn($s) => $s !== ''));
        $body = $r['body'];
        $q = $r['query'];
        if ($m !== 'GET') {
            if (($r['headers']['x-sklad'] ?? '') !== '1') throw new HttpError(403, 'csrf');
            $origin = $r['headers']['origin'] ?? null;
            if ($origin !== null && (parse_url($origin, PHP_URL_HOST) . (($port = parse_url($origin, PHP_URL_PORT)) ? ":$port" : '')) !== $r['host']) throw new HttpError(403, 'csrf');
        }
        self::sweep($dir);
        $head = $p[0] ?? '';
        $lang = ($body['lang'] ?? $q['lang'] ?? '') === 'en' ? 'en' : 'cs';

        if ($head === 'session' && $m === 'POST' && ($p[1] ?? '') === 'start') {
            $role = $body['role'] ?? '';
            if (!in_array($role, Auth::ROLES, true)) throw new HttpError(422, 'invalid', 'role');
            $id = (string)($r['cookies']['skl_sb'] ?? '');
            $db = Sandbox::open($id, $dir);
            if (!$db) { $id = Sandbox::create($lang, $dir); $db = Sandbox::open($id, $dir); }
            return [200, self::setRole($db, $role), $id];
        }
        if ($head === 'session' && $m === 'POST' && ($p[1] ?? '') === 'reset') {
            $old = (string)($r['cookies']['skl_sb'] ?? '');
            $odb = Sandbox::open($old, $dir);
            $role = $odb ? ($odb->query("SELECT value FROM settings WHERE key='role'")->fetchColumn() ?: 'clerk') : 'clerk';
            if ($odb) { $odb = null; @unlink(Sandbox::path($old, $dir)); }
            $id = Sandbox::create($lang, $dir);
            return [200, self::setRole(Sandbox::open($id, $dir), $role), $id];
        }

        $id = (string)($r['cookies']['skl_sb'] ?? '');
        $db = Sandbox::open($id, $dir);
        if ($head === 'session' && $m === 'GET') {
            if (!$db) return [200, ['role' => null, 'lang' => null, 'user' => null]];
            Sandbox::touch($id, $dir);
            $role = $db->query("SELECT value FROM settings WHERE key='role'")->fetchColumn() ?: null;
            return [200, $role ? self::sessionInfo($db, $role) : ['role' => null, 'lang' => Sandbox::lang($db), 'user' => null], $id];
        }
        // the demo codes need no role: the sheet of barcodes can be opened on another screen
        if ($head === 'codes' && $m === 'GET') {
            if ($db) Sandbox::touch($id, $dir);
            return [200, Stock::codes($db ?? Db::open(Sandbox::template($lang, $dir)))];
        }
        if (!$db) throw new HttpError(401, 'no_session');
        Sandbox::touch($id, $dir);
        $role = $db->query("SELECT value FROM settings WHERE key='role'")->fetchColumn();
        if (!$role) throw new HttpError(401, 'no_session');
        $actor = Auth::actor($db, (string)$role);
        $n = count($p);

        $res = match (true) {
            $head === 'products' && $n === 1 && $m === 'GET' => Stock::products($db, $q['q'] ?? null, ($q['low'] ?? '') === '1'),
            $head === 'products' && $n === 1 && $m === 'POST' => ['id' => Stock::create($db, $actor, self::obj($body))],
            $head === 'products' && $n === 3 && $p[1] === 'ean' && $m === 'GET' => Stock::byEan($db, $p[2]),
            $head === 'products' && $n === 2 && $m === 'GET' => Stock::get($db, (int)$p[1]),
            $head === 'products' && $n === 2 && $m === 'PUT' => (function () use ($db, $actor, $p, $body) { Stock::update($db, $actor, (int)$p[1], self::obj($body)); return ['ok' => true]; })(),
            $head === 'products' && $n === 2 && $m === 'DELETE' => (function () use ($db, $actor, $p) { Stock::delete($db, $actor, (int)$p[1]); return ['ok' => true]; })(),
            $head === 'products' && $n === 3 && $p[2] === 'retire' && $m === 'POST' => (function () use ($db, $actor, $p) { Stock::retire($db, $actor, (int)$p[1]); return ['ok' => true]; })(),
            $head === 'movements' && $n === 1 && $m === 'GET' => Stock::movements($db, $q),
            $head === 'movements' && $n === 1 && $m === 'POST' => Stock::move($db, $actor, self::obj($body)),
            $head === 'export' && $m === 'GET' => ['_csv' => Stock::csv($db, $actor, $q, $lang)],
            $head === 'dashboard' && $m === 'GET' => Stock::dashboard($db, $actor),
            default => throw new HttpError(404, 'not_found'),
        };
        return [200, $res, $id];
    }

    private static function obj($b): array
    {
        if (!is_array($b)) throw new HttpError(422, 'invalid');
        return $b;
    }

    private static function setRole(PDO $db, string $role): array
    {
        $db->prepare("INSERT OR REPLACE INTO settings(key, value) VALUES('role', ?)")->execute([$role]);
        return self::sessionInfo($db, $role);
    }

    private static function sessionInfo(PDO $db, string $role): array
    {
        $u = Auth::actor($db, $role);
        return ['role' => $role, 'lang' => Sandbox::lang($db), 'user' => ['id' => $u['user_id'], 'name' => $u['name']]];
    }

    /** Old copies are removed during normal requests, at most every 10 minutes (marker file). */
    private static function sweep(string $dir): void
    {
        $mark = rtrim($dir, '/') . '/.cleanup';
        if (is_file($mark) && filemtime($mark) > time() - 600) return;
        @touch($mark);
        Sandbox::cleanup($dir);
    }
}

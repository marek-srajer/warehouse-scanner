<?php
declare(strict_types=1);

final class HttpError extends Exception
{
    public function __construct(public int $status, public string $err, public ?string $field = null)
    {
        parent::__construct($err);
    }
}

final class Auth
{
    public const ROLES = ['clerk', 'manager'];

    /** The acting user of a role inside one sandbox: the first user with that role. */
    public static function actor(PDO $db, string $role): array
    {
        $u = $db->prepare('SELECT id, name FROM users WHERE role = ? ORDER BY id LIMIT 1');
        $u->execute([$role]);
        $r = $u->fetch();
        if (!$r) throw new HttpError(403, 'forbidden');
        return ['role' => $role, 'user_id' => (int)$r['id'], 'name' => $r['name']];
    }

    public static function require(array $actor, string ...$roles): void
    {
        if (!in_array($actor['role'], $roles, true)) throw new HttpError(403, 'forbidden');
    }
}

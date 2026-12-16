<?php
declare(strict_types=1);

final class Db
{
    public static function open(string $path): PDO
    {
        $db = new PDO('sqlite:' . $path);
        $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $db->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
        $db->exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000');
        return $db;
    }

    public static function schema(PDO $db): void
    {
        $db->exec(<<<'SQL'
CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE users (id INTEGER PRIMARY KEY, role TEXT NOT NULL, name TEXT NOT NULL);
CREATE TABLE products (
  id INTEGER PRIMARY KEY, ean TEXT NOT NULL UNIQUE, name TEXT NOT NULL, unit TEXT NOT NULL,
  location TEXT NOT NULL, min_qty INTEGER NOT NULL DEFAULT 0, qty INTEGER NOT NULL DEFAULT 0 CHECK (qty >= 0),
  active INTEGER NOT NULL DEFAULT 1);
CREATE TABLE movements (
  id INTEGER PRIMARY KEY, product_id INTEGER NOT NULL REFERENCES products(id), user_id INTEGER NOT NULL REFERENCES users(id),
  user_name TEXT NOT NULL, type TEXT NOT NULL CHECK (type IN ('in','out','count')), delta INTEGER NOT NULL,
  before_qty INTEGER NOT NULL, after_qty INTEGER NOT NULL, note TEXT NOT NULL DEFAULT '', at INTEGER NOT NULL);
CREATE INDEX idx_mov_product ON movements(product_id);
CREATE INDEX idx_mov_at ON movements(at);
SQL);
    }
}

<?php

namespace App\Services;

final class Allocation
{
    public static function split(int $coins, int $host, int $agency): array
    {
        if ($coins < 1 || $host < 0 || $agency < 0 || $host + $agency > 10000 || $coins > intdiv(PHP_INT_MAX, 10000)) {
            throw new \InvalidArgumentException('Invalid distribution.');
        }
        $first = intdiv($coins * $host, 10000);
        $second = intdiv($coins * $agency, 10000);

        return [$first, $second, $coins - $first - $second];
    }
}

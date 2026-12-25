<?php

namespace Tests\Unit;

use App\Services\Allocation;
use PHPUnit\Framework\TestCase;

class ExampleTest extends TestCase
{
    public function test_rounding_preserves_every_unit()
    {
        foreach ([1, 17, 99, 10000, 100000000000] as $amount) {
            $split = Allocation::split($amount, 6250, 3750);
            $this->assertSame($amount, array_sum($split));
            $this->assertContains($split[2], [0, 1]);
        }
        $this->expectException(\InvalidArgumentException::class);
        Allocation::split(100, 9000, 1001);
    }
}

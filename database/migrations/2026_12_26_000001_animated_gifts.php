<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Suggested prices; every new gift stays disabled until an administrator enables it. */
    private array $catalog = [
        'Love' => ['Heart' => 10, 'Diamond' => 199],
        'Animals' => ['Cat' => 99, 'Lion' => 2999],
        'Vehicles' => ['Sports Car' => 999, 'Train' => 1999, 'Jet' => 4999, 'Rocket' => 9999],
    ];

    public function up(): void
    {
        Schema::table('gifts', function (Blueprint $t) {
            // Optional uploaded artwork (public disk paths) and the full-screen effect to play.
            $t->string('icon')->nullable();
            $t->string('animation')->nullable();
            $t->string('animation_type', 10)->nullable();
            $t->string('effect', 12)->nullable();
            $t->unsignedInteger('position')->default(0);
        });
        foreach ($this->catalog as $category => $gifts) {
            DB::table('gift_categories')->insertOrIgnore(['name' => $category]);
            $id = DB::table('gift_categories')->whereName($category)->value('id');
            foreach ($gifts as $name => $coins) {
                DB::table('gifts')->insertOrIgnore(['category_id' => $id, 'name' => $name, 'coins' => $coins, 'enabled' => false]);
            }
        }
    }

    public function down(): void
    {
        Schema::table('gifts', function (Blueprint $t) {
            $t->dropColumn(['icon', 'animation', 'animation_type', 'effect', 'position']);
        });
    }
};

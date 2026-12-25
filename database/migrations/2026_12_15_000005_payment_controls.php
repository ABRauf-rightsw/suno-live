<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('reversals', function (Blueprint $t) {
            $t->foreignId('operation_id')->constrained('operations');
            $t->primary('operation_id');
            $t->foreignId('original_id')->constrained('operations');
            $t->unique('original_id');
        });
        Schema::create('transfers', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained('users');
            $t->foreignId('source_id')->constrained('agencies');
            $t->foreignId('destination_id')->constrained('agencies');
            $t->string('status')->default('pending');
            $t->timestamps();
        });
        Schema::create('achievements', function (Blueprint $t) {
            $t->id();
            $t->string('metric');
            $t->unsignedBigInteger('threshold');
            $t->string('name')->unique();
            $t->string('icon');
        });
        Schema::create('methods', function (Blueprint $t) {
            $t->string('name', 60)->primary();
            $t->boolean('enabled')->default(true);
        });
        Schema::table('payouts', function (Blueprint $t) {
            $t->foreignId('processor_id')->nullable()->constrained('users');
        });
    }

    public function down(): void
    {
        Schema::table('payouts', fn (Blueprint $t) => $t->dropConstrainedForeignId('processor_id'));
        Schema::dropIfExists('methods');
        Schema::dropIfExists('achievements');
        Schema::dropIfExists('transfers');
        Schema::dropIfExists('reversals');
    }
};

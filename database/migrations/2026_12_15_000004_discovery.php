<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('categories', function (Blueprint $t) {
            $t->string('name', 40)->primary();
            $t->boolean('enabled')->default(true);
        });
        Schema::create('levels', function (Blueprint $t) {
            $t->id();
            $t->string('metric', 16);
            $t->unsignedBigInteger('threshold');
            $t->string('name', 40);
            $t->unique(['metric', 'threshold']);
        });
        Schema::table('rooms', function (Blueprint $t) {
            $t->string('cover')->nullable();
            $t->text('description')->nullable();
            $t->boolean('featured')->default(false);
            $t->boolean('official')->default(false);
            $t->index(['kind', 'closed_at', 'country']);
        });
        Schema::table('participants', function (Blueprint $t) {
            $t->timestamp('seen_at')->nullable()->index();
        });
        Schema::table('users', function (Blueprint $t) {
            $t->timestamp('online_at')->nullable()->index();
        });
    }

    public function down(): void
    {
        Schema::table('rooms', function (Blueprint $t) {
            $t->dropIndex(['kind', 'closed_at', 'country']);
            $t->dropColumn(['description', 'cover', 'featured', 'official']);
        });
        Schema::table('participants', fn (Blueprint $t) => $t->dropColumn('seen_at'));
        Schema::table('users', fn (Blueprint $t) => $t->dropColumn('online_at'));
        Schema::dropIfExists('levels');
        Schema::dropIfExists('categories');
    }
};

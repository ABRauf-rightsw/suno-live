<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('rooms', function (Blueprint $t) {
            $t->id();
            $t->foreignId('owner_id')->constrained('users');
            $t->string('kind', 12)->index();
            $t->string('name');
            $t->string('category');
            $t->string('country', 2)->index();
            $t->string('announcement')->nullable();
            $t->string('password')->nullable();
            $t->string('pair')->nullable()->unique();
            $t->unsignedTinyInteger('seats');
            $t->boolean('chat')->default(true);
            $t->timestamp('closed_at')->nullable()->index();
            $t->timestamps();
        });
        Schema::create('participants', function (Blueprint $t) {
            $t->id();
            $t->foreignId('room_id')->constrained('rooms');
            $t->foreignId('user_id')->constrained('users');
            $t->boolean('moderator')->default(false);
            $t->boolean('accepted')->default(true);
            $t->boolean('banned')->default(false);
            $t->boolean('muted')->default(false);
            $t->unsignedTinyInteger('seat')->nullable();
            $t->unsignedTinyInteger('requested')->nullable();
            $t->unsignedBigInteger('read_id')->default(0);
            $t->timestamps();
            $t->unique(['room_id', 'user_id']);
            $t->unique(['room_id', 'seat']);
        });
        Schema::create('seat_locks', function (Blueprint $t) {
            $t->foreignId('room_id')->constrained('rooms');
            $t->unsignedTinyInteger('seat');
            $t->primary(['room_id', 'seat']);
        });
        Schema::create('messages', function (Blueprint $t) {
            $t->id();
            $t->foreignId('room_id')->constrained('rooms');
            $t->foreignId('user_id')->constrained('users');
            $t->text('body');
            $t->timestamps();
            $t->index(['room_id', 'id']);
        });
        Schema::create('agora_sessions', function (Blueprint $t) {
            $t->id();
            $t->foreignId('room_id')->constrained('rooms');
            $t->foreignId('user_id')->constrained('users');
            $t->boolean('publisher');
            $t->timestamp('starts_at');
            $t->timestamp('ends_at');
            $t->unsignedInteger('seconds');
            $t->index(['user_id', 'ends_at']);
            $t->index('starts_at');
        });

    }

    public function down(): void
    {

        Schema::dropIfExists('agora_sessions');
        Schema::dropIfExists('messages');
        Schema::dropIfExists('seat_locks');
        Schema::dropIfExists('participants');
        Schema::dropIfExists('rooms');
    }
};

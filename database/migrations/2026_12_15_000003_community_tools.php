<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('devices', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained('users');
            $t->foreignId('session_id')->unique()->constrained('personal_access_tokens')->cascadeOnDelete();
            $t->string('digest', 64)->unique();
            $t->text('token');
        });
        Schema::create('notices', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained('users');
            $t->string('topic');
            $t->unsignedBigInteger('subject');
            $t->timestamp('read_at')->nullable();
            $t->timestamp('created_at')->useCurrent();
            $t->index(['user_id', 'id']);
        });
        Schema::create('events', function (Blueprint $t) {
            $t->id();
            $t->string('name');
            $t->string('country', 2);
            $t->string('description');
            $t->dateTime('starts_at');
            $t->dateTime('ends_at');
        });
        Schema::create('event_user', function (Blueprint $t) {
            $t->foreignId('event_id')->constrained('events');
            $t->foreignId('user_id')->constrained('users');
            $t->primary(['event_id', 'user_id']);
        });
        Schema::create('pages', function (Blueprint $t) {
            $t->string('slug')->primary();
            $t->text('body')->nullable();
        });
        Schema::create('referrals', function (Blueprint $t) {
            $t->foreignId('user_id')->constrained('users');
            $t->foreignId('inviter_id')->constrained('users');
            $t->primary('user_id');
        });

    }

    public function down(): void
    {

        Schema::dropIfExists('referrals');
        Schema::dropIfExists('pages');
        Schema::dropIfExists('event_user');
        Schema::dropIfExists('events');
        Schema::dropIfExists('notices');
        Schema::dropIfExists('devices');
    }
};

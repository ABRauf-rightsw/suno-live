<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('agencies', function (Blueprint $t) {
            $t->id();
            $t->foreignId('owner_id')->constrained('users');
            $t->unique('owner_id');
            $t->string('name');
            $t->string('country', 2);
            $t->string('code')->unique();
            $t->text('verification');
            $t->string('status')->default('pending');
            $t->timestamps();
        });
        Schema::create('hosts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained('users');
            $t->unique('user_id');
            $t->foreignId('agency_id')->constrained('agencies');
            $t->text('verification');
            $t->string('status')->default('pending');
            $t->timestamps();
        });
        Schema::create('wallets', function (Blueprint $t) {
            $t->foreignId('user_id')->constrained('users');
            $t->primary('user_id');
            $t->unsignedBigInteger('coins')->default(0);
            $t->unsignedBigInteger('bonus')->default(0);
            $t->unsignedBigInteger('diamonds')->default(0);
            $t->unsignedBigInteger('available')->default(0);
            $t->unsignedBigInteger('reserved')->default(0);
        });
        Schema::create('operations', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained('users');
            $t->string('nonce', 80);
            $t->string('kind', 32);
            $t->string('fingerprint');
            $t->json('details');
            $t->timestamp('created_at')->useCurrent();
            $t->unique(['user_id', 'nonce']);
        });
        Schema::create('postings', function (Blueprint $t) {
            $t->id();
            $t->foreignId('operation_id')->constrained('operations');
            $t->foreignId('user_id')->constrained('users');
            $t->string('asset', 16);
            $t->bigInteger('delta');
            $t->unsignedBigInteger('balance');
            $t->timestamp('created_at')->useCurrent();
            $t->index(['user_id', 'asset']);
        });
        Schema::create('gift_categories', function (Blueprint $t) {
            $t->id();
            $t->string('name')->unique();
        });
        Schema::create('gifts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('category_id')->constrained('gift_categories');
            $t->string('name')->unique();
            $t->unsignedInteger('coins')->nullable();
            $t->boolean('enabled')->default(false);
        });
        Schema::create('packages', function (Blueprint $t) {
            $t->id();
            $t->string('name');
            $t->unsignedInteger('coins');
            $t->unsignedInteger('bonus');
            $t->unsignedInteger('paisa');
            $t->boolean('enabled')->default(true);
        });
        Schema::create('rates', function (Blueprint $t) {
            $t->id();
            $t->string('country', 2)->unique();
            $t->unsignedSmallInteger('host_bps');
            $t->unsignedSmallInteger('agency_bps');
            $t->unsignedInteger('paisa_per_thousand');
            $t->unsignedInteger('minimum');
            $t->unsignedInteger('fee');
            $t->timestamps();
        });
        Schema::create('payouts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained('users');
            $t->foreignId('operation_id')->constrained('operations');
            $t->unique('operation_id');
            $t->string('kind');
            $t->string('method');
            $t->unsignedBigInteger('paisa');
            $t->unsignedInteger('fee')->default(0);
            $t->text('destination')->nullable();
            $t->string('proof')->nullable();
            $t->string('reference')->nullable()->unique();
            $t->string('status')->default('pending')->index();
            $t->timestamps();
        });
        Schema::create('gift_history', function (Blueprint $t) {
            $t->id();
            $t->foreignId('operation_id')->constrained('operations');
            $t->unique('operation_id');
            $t->foreignId('user_id')->constrained('users');
            $t->foreignId('recipient_id')->constrained('users');
            $t->foreignId('room_id')->constrained('rooms');
            $t->foreignId('gift_id')->constrained('gifts');
            $t->unsignedBigInteger('coins');
            $t->unsignedBigInteger('host_share');
            $t->unsignedBigInteger('agency_share');
            $t->unsignedBigInteger('platform_share');
            $t->timestamp('created_at')->useCurrent();
            $t->index(['recipient_id', 'created_at']);
        });
        Schema::create('memberships', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained('users');
            $t->string('tier');
            $t->timestamp('expires_at');
            $t->unique(['user_id', 'tier']);
        });
        Schema::create('battles', function (Blueprint $t) {
            $t->id();
            $t->foreignId('room_id')->constrained('rooms');
            $t->foreignId('user_id')->constrained('users');
            $t->foreignId('opponent_id')->constrained('users');
            $t->timestamp('starts_at')->nullable();
            $t->timestamp('ends_at')->nullable();
            $t->index(['room_id', 'ends_at']);
        });

    }

    public function down(): void
    {

        Schema::dropIfExists('battles');
        Schema::dropIfExists('memberships');
        Schema::dropIfExists('gift_history');
        Schema::dropIfExists('payouts');
        Schema::dropIfExists('rates');
        Schema::dropIfExists('packages');
        Schema::dropIfExists('gifts');
        Schema::dropIfExists('gift_categories');
        Schema::dropIfExists('postings');
        Schema::dropIfExists('operations');
        Schema::dropIfExists('wallets');
        Schema::dropIfExists('hosts');
        Schema::dropIfExists('agencies');
    }
};

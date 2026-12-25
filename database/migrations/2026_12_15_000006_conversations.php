<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('message_images', function (Blueprint $t) {
            $t->foreignId('message_id')->primary()->constrained('messages')->cascadeOnDelete();
            $t->string('path');
        });
        Schema::create('conversation_mutes', function (Blueprint $t) {
            $t->foreignId('room_id')->constrained('rooms');
            $t->foreignId('user_id')->constrained('users');
            $t->primary(['room_id', 'user_id']);
        });
        Schema::table('rooms', function (Blueprint $t) {
            $t->timestamp('answered_at')->nullable();
            $t->unsignedBigInteger('pinned_id')->nullable();
        });
        Schema::table('messages', fn (Blueprint $t) => $t->boolean('image')->default(false));
    }

    public function down(): void
    {
        Schema::table('rooms', fn (Blueprint $t) => $t->dropColumn(['answered_at', 'pinned_id']));
        Schema::table('messages', fn (Blueprint $t) => $t->dropColumn('image'));
        Schema::dropIfExists('conversation_mutes');
        Schema::dropIfExists('message_images');
    }
};

<?php

use App\Http\Controllers\RoomController;
use App\Models\Room;
use App\Services\Agora;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Route;

Route::match(['put', 'delete'], 'bookmarks/{room}', [RoomController::class, 'bookmark']);
Route::get('rooms', [RoomController::class, 'index']);
Route::get('spotlight', [RoomController::class, 'spotlight']);
Route::post('rooms', [RoomController::class, 'create'])->middleware('throttle:15,1,create');
Route::get('rooms/{room}', [RoomController::class, 'show']);
Route::post('rooms/{id}/{action}', [RoomController::class, 'act']);
Route::post('agora/{id}', fn (Request $r, Agora $rtc, int $id) => $rtc->issue($r->user(), $id))->middleware('throttle:12,1,audio');
Route::delete('agora/{id}', function (Request $r, Agora $rtc, int $id) {
    $rtc->release($r->user(), $id);

    return response()->noContent();
})->middleware('throttle:30,1,audio-release');

require __DIR__.'/economy.php';

require __DIR__.'/engagement.php';

require __DIR__.'/discovery.php';

Route::get('rooms/{room}/messages', function (Request $r, Room $room) {
    Gate::authorize('view', $room);
    $r->validate(['q' => 'nullable|string|max:100', 'before' => 'sometimes|integer|min:1']);

    return DB::table('messages')->whereRoomId($room->id)->when($r->filled('q'), fn ($q) => $q->where('image', false)->whereRaw('LOCATE(?,body)>0', [$r->q]))->when($r->before, fn ($q) => $q->where('id', '<', $r->before))->latest('id')->limit(80)->get()->reverse()->values();
});

require __DIR__.'/conversations.php';

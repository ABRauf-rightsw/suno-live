<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\DB;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens,HasFactory,Notifiable;

    protected $attributes = ['status' => 'active', 'country' => 'PK'];

    protected $fillable = ['name', 'username', 'email', 'password', 'country', 'birth_date', 'gender', 'show_gender', 'avatar', 'bio'];

    protected $visible = ['id', 'name', 'username', 'country', 'suno_id', 'avatar', 'bio', 'tier', 'is_host'];

    protected $casts = ['password' => 'hashed', 'email_verified_at' => 'datetime', 'show_gender' => 'boolean'];

    protected static function booted(): void
    {
        static::creating(function ($user) {
            do {
                $user->suno_id = random_int(10000000, 99999999);
            } while (self::whereSunoId($user->suno_id)->exists());
        });
        static::created(fn ($user) => DB::table('role_user')->insert(['user_id' => $user->id, 'role' => 'user']));
    }

    public function scopeWithBadges($query)
    {
        return $query->addSelect(['users.*', 'tier' => DB::table('memberships')->select('tier')->whereColumn('user_id', 'users.id')->where('expires_at', '>', now())->orderBy('tier')->limit(1), 'is_host' => DB::table('hosts')->selectRaw('1')->whereColumn('user_id', 'users.id')->whereStatus('approved')->limit(1)]);
    }

    public function permits(string $permission): bool
    {
        return $this->status === 'active' && DB::table('role_user')->join('roles', 'role', '=', 'roles.name')->where('user_id', $this->id)->where(fn ($q) => $q->whereJsonContains('permissions', '*')->orWhereJsonContains('permissions', $permission))->exists();
    }

    public function managesCommunity(): bool
    {
        return $this->status === 'active' && DB::table('role_user')->whereUserId($this->id)->whereIn('role', ['super_admin', 'admin'])->exists();
    }

    public function blocked()
    {
        return DB::table('relationships')->where('kind', 'block')->where('user_id', $this->id)->select('peer_id')->union(DB::table('relationships')->where('kind', 'block')->where('peer_id', $this->id)->select('user_id'));
    }
}

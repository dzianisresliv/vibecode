<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

#[Fillable(['name', 'email', 'role_id', 'password'])]
#[Hidden(['password', 'remember_token', 'two_factor_secret'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'two_factor_secret' => 'encrypted',       // в базе секрет зашифрован ключом APP_KEY
            'two_factor_confirmed_at' => 'datetime',
            'disabled_at' => 'datetime',              // вход отключён Owner (null — включён)
        ];
    }

    // Роль пользователя из таблицы roles (по колонке users.role_id)
    public function role(): BelongsTo
    {
        return $this->belongsTo(Role::class);
    }

    // Инструменты, которые добавил пользователь
    public function tools(): HasMany
    {
        return $this->hasMany(Tool::class);
    }
}

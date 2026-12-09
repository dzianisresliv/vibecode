<?php

namespace App\Services;

use App\Models\User;
use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;
use Illuminate\Support\Str;
use PragmaRX\Google2FA\Google2FA;

// Всё про коды Google Authenticator в одном месте: создать секрет, нарисовать QR, проверить код,
// резервные коды
class TwoFactor
{
    public function __construct(private Google2FA $google2fa) {}

    // Новый случайный секрет (32 символа base32)
    public function newSecret(): string
    {
        return $this->google2fa->generateSecretKey(32);
    }

    // QR-код в виде SVG: его сканирует Google Authenticator, внутри — секрет и подпись «AI Tools Platform: email»
    public function qrSvg(User $user, string $secret): string
    {
        $url = $this->google2fa->getQRCodeUrl('AI Tools Platform', $user->email, $secret);
        $writer = new Writer(new ImageRenderer(new RendererStyle(200), new SvgImageBackEnd));

        return $writer->writeString($url);
    }

    // Проверить код. window 1 — принимаем ещё и соседний 30-секундный код (часы телефона могут спешить).
    // Код, который уже использовали, второй раз не пройдёт (two_factor_last_slot) — его нельзя «подсмотреть и повторить».
    public function verify(User $user, string $secret, string $code): bool
    {
        $code = preg_replace('/\s+/', '', $code); // «123 456» → «123456»
        $slot = $this->google2fa->verifyKeyNewer($secret, $code, $user->two_factor_last_slot, 1);

        if ($slot === false) {
            return false;
        }

        $user->forceFill(['two_factor_last_slot' => $slot === true ? $this->google2fa->getTimestamp() : $slot])->save();

        return true;
    }

    public const RECOVERY_CODES = 8;

    // Новые резервные коды: 8 штук вида «ab12c-3de4f». Пользователю — сами коды (показать один раз),
    // в базу — только их отпечатки: по базе коды не восстановить. Старые коды перестают работать
    public function newRecoveryCodes(User $user): array
    {
        $codes = [];
        for ($i = 0; $i < self::RECOVERY_CODES; $i++) {
            $raw = Str::lower(Str::random(10)); // 10 случайных букв и цифр
            $codes[] = substr($raw, 0, 5).'-'.substr($raw, 5);
        }
        $user->forceFill(['two_factor_recovery_codes' => array_map($this->fingerprint(...), $codes)])->save();

        return $codes;
    }

    // Войти резервным кодом: подошёл — вычёркиваем его (каждый код работает один раз)
    public function useRecoveryCode(User $user, string $code): bool
    {
        $hashes = $user->two_factor_recovery_codes ?? [];
        $given = $this->fingerprint($code);
        foreach ($hashes as $i => $hash) {
            if (hash_equals($hash, $given)) { // сравнение за одинаковое время
                unset($hashes[$i]);
                $user->forceFill(['two_factor_recovery_codes' => array_values($hashes)])->save();

                return true;
            }
        }

        return false;
    }

    // Отпечаток кода. Пробелы, дефис и регистр не важны: «AB12C 3DE4F» = «ab12c-3de4f».
    // sha256 без «соли» достаточно: код случайный и длинный, подобрать его по отпечатку нельзя
    private function fingerprint(string $code): string
    {
        return hash('sha256', Str::lower(preg_replace('/[\s-]+/', '', $code)));
    }
}

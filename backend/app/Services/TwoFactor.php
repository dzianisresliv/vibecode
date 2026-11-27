<?php

namespace App\Services;

use App\Models\User;
use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;
use PragmaRX\Google2FA\Google2FA;

// Всё про коды Google Authenticator в одном месте: создать секрет, нарисовать QR, проверить код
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
}

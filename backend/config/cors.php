<?php

// CORS — каким сайтам браузер разрешит читать ответы API.
// По умолчанию Laravel разрешает всем (*). У нас к API обращается только Next.js,
// поэтому разрешён один адрес — FRONTEND_URL из .env.
return [

    'paths' => ['api/*'],

    'allowed_methods' => ['GET', 'POST', 'PUT', 'DELETE'],

    'allowed_origins' => [env('FRONTEND_URL', 'http://localhost:3000')],

    'allowed_origins_patterns' => [],

    'allowed_headers' => ['Accept', 'Authorization', 'Content-Type'],

    'exposed_headers' => [],

    'max_age' => 0,

    'supports_credentials' => false,

];

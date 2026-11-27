<?php

namespace Tests\Feature;

// use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ExampleTest extends TestCase
{
    // Laravel отвечает на проверку связи (стартовой страницы нет — только API)
    public function test_the_api_ping_returns_a_successful_response(): void
    {
        $response = $this->getJson('/api/ping');

        $response->assertStatus(200)->assertJsonStructure(['message', 'time']);
    }
}

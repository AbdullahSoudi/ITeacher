<?php

namespace Tests\Unit;

use App\Support\YouTubeUrl;
use PHPUnit\Framework\TestCase;

class YouTubeUrlTest extends TestCase
{
    public function test_supported_and_invalid_urls(): void
    {
        $cases = json_decode(file_get_contents(__DIR__.'/../fixtures/youtube-urls.json'), true, 512, JSON_THROW_ON_ERROR);
        foreach ($cases as [$url, $expected]) {
            $this->assertSame($expected, YouTubeUrl::videoId($url), $url);
        }
        $this->assertNull(YouTubeUrl::videoId(null));
        $this->assertNull(YouTubeUrl::videoId(['v' => 'abcdefghijk']));
    }
}

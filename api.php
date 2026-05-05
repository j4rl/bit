<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');

$dataDir = __DIR__ . DIRECTORY_SEPARATOR . 'data';

if (!is_dir($dataDir) && !mkdir($dataDir, 0775, true)) {
    respond(500, ['error' => 'Kunde inte skapa datamappen.']);
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$action = $_GET['action'] ?? '';
$input = readJsonBody();

try {
    if ($action === 'create' && $method === 'POST') {
        $competition = normalizeCompetition($input);
        $competition['id'] = generateCompetitionId();
        $competition['startedAt'] = date(DATE_ATOM);
        $competition['startedDate'] = date('Y-m-d');
        $competition['updatedAt'] = $competition['startedAt'];
        saveCompetition($dataDir, $competition);
        respond(200, ['competition' => withStatusAvailability($competition)]);
    }

    if ($action === 'load' && $method === 'GET') {
        $id = normalizeId($_GET['id'] ?? '');
        $competition = loadCompetition($dataDir, $id);
        respond(200, ['competition' => withStatusAvailability($competition)]);
    }

    if ($action === 'score' && $method === 'POST') {
        $id = normalizeId($input['id'] ?? '');
        $round = filter_var($input['round'] ?? null, FILTER_VALIDATE_INT);
        $teamIndex = filter_var($input['teamIndex'] ?? null, FILTER_VALIDATE_INT);
        $points = filter_var($input['points'] ?? null, FILTER_VALIDATE_INT);

        $competition = loadCompetition($dataDir, $id);
        if ($round < 1 || $round > (int) $competition['rounds']) {
            respond(400, ['error' => 'Ogiltigt moment.']);
        }
        if ($teamIndex < 0 || $teamIndex >= count($competition['teams'])) {
            respond(400, ['error' => 'Ogiltigt lag.']);
        }
        if ($points < 1 || $points > 5) {
            respond(400, ['error' => 'Poäng måste vara 1-5.']);
        }

        if (!isset($competition['scoresByRound'][(string) $round]) || !is_array($competition['scoresByRound'][(string) $round])) {
            $competition['scoresByRound'][(string) $round] = [];
        }

        $competition['scoresByRound'][(string) $round][(string) $teamIndex] = $points;
        $competition['updatedAt'] = date(DATE_ATOM);
        saveCompetition($dataDir, $competition);
        respond(200, ['competition' => withStatusAvailability($competition)]);
    }

    respond(404, ['error' => 'Okänt API-anrop.']);
} catch (RuntimeException $error) {
    respond(400, ['error' => $error->getMessage()]);
}

function readJsonBody(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }

    $data = json_decode($raw, true);
    if (!is_array($data)) {
        respond(400, ['error' => 'Ogiltig JSON.']);
    }

    return $data;
}

function normalizeCompetition(array $input): array
{
    $teams = array_values(array_filter(array_map('cleanText', $input['teams'] ?? []), static fn($value) => $value !== ''));
    $tasks = array_values(array_filter(array_map('cleanText', $input['tasks'] ?? []), static fn($value) => $value !== ''));
    $rounds = filter_var($input['rounds'] ?? null, FILTER_VALIDATE_INT);
    $timeLimitSeconds = filter_var($input['timeLimitSeconds'] ?? 0, FILTER_VALIDATE_INT);

    if (count($teams) < 2) {
        throw new RuntimeException('Minst två lag behövs.');
    }
    if ($rounds < 1 || $rounds > 20) {
        throw new RuntimeException('Antal moment måste vara 1-20.');
    }

    while (count($tasks) < $rounds) {
        $tasks[] = 'Moment ' . (count($tasks) + 1);
    }

    $scoresByRound = [];
    for ($round = 1; $round <= $rounds; $round += 1) {
        $scoresByRound[(string) $round] = [];
    }

    $timeLimitsByRound = normalizeTimeLimits($input['timeLimitsByRound'] ?? [], $rounds, max(0, (int) $timeLimitSeconds));

    return [
        'teams' => array_slice($teams, 0, 12),
        'tasks' => array_slice($tasks, 0, $rounds),
        'host' => cleanText($input['host'] ?? '') ?: 'Tävlingsledaren',
        'rounds' => $rounds,
        'timeLimitSeconds' => max(0, (int) $timeLimitSeconds),
        'timeLimitsByRound' => $timeLimitsByRound,
        'scoresByRound' => $scoresByRound,
    ];
}

function normalizeTimeLimits(mixed $rawLimits, int $rounds, int $fallbackSeconds): array
{
    $rawLimits = is_array($rawLimits) ? array_values($rawLimits) : [];
    $limits = [];

    for ($index = 0; $index < $rounds; $index += 1) {
        $seconds = filter_var($rawLimits[$index] ?? $fallbackSeconds, FILTER_VALIDATE_INT);
        $limits[] = min(10800, max(0, (int) $seconds));
    }

    return $limits;
}

function cleanText(mixed $value): string
{
    return trim((string) preg_replace('/\s+/u', ' ', (string) $value));
}

function normalizeId(mixed $id): string
{
    $id = strtoupper(trim((string) $id));
    if (!preg_match('/^[A-Z0-9-]{8,32}$/', $id)) {
        throw new RuntimeException('Ogiltigt tävlings-id.');
    }

    return $id;
}

function generateCompetitionId(): string
{
    return 'BIT-' . date('Ymd') . '-' . strtoupper(bin2hex(random_bytes(3)));
}

function competitionPath(string $dataDir, string $id): string
{
    return $dataDir . DIRECTORY_SEPARATOR . $id . '.json';
}

function loadCompetition(string $dataDir, string $id): array
{
    $path = competitionPath($dataDir, $id);
    if (!is_file($path)) {
        throw new RuntimeException('Tävlingen hittades inte.');
    }

    $data = json_decode((string) file_get_contents($path), true);
    if (!is_array($data)) {
        throw new RuntimeException('Tävlingsfilen är skadad.');
    }

    $rounds = (int) ($data['rounds'] ?? count($data['tasks'] ?? []));
    $fallbackSeconds = (int) ($data['timeLimitSeconds'] ?? 0);
    $data['timeLimitsByRound'] = normalizeTimeLimits($data['timeLimitsByRound'] ?? [], $rounds, $fallbackSeconds);

    return $data;
}

function saveCompetition(string $dataDir, array $competition): void
{
    $id = normalizeId($competition['id'] ?? '');
    $path = competitionPath($dataDir, $id);
    $competition['scoresByRound'] = normalizeScoresForJson($competition['scoresByRound'] ?? []);
    $json = json_encode($competition, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);

    if ($json === false || file_put_contents($path, $json . PHP_EOL, LOCK_EX) === false) {
        respond(500, ['error' => 'Kunde inte spara tävlingen.']);
    }
}

function normalizeScoresForJson(array $scoresByRound): object
{
    $normalized = [];
    foreach ($scoresByRound as $round => $scores) {
        $normalized[(string) $round] = (object) ($scores ?: []);
    }

    return (object) $normalized;
}

function withStatusAvailability(array $competition): array
{
    $competition['statusAvailable'] = ($competition['startedDate'] ?? '') === date('Y-m-d');
    return $competition;
}

function respond(int $status, array $payload): never
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

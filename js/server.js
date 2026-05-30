const crypto = require('crypto');
const fs = require('fs');
const fsp = require('fs/promises');
const http = require('http');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const PRIVATE_DIR = path.join(ROOT_DIR, 'private');
const MESSAGES_FILE = path.join(PRIVATE_DIR, 'messages.json');
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1';
const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';
const MAX_BODY_SIZE = 1024 * 1024;
const SESSION_TIME = 1000 * 60 * 60 * 2;

const sessions = new Map();
const mimeTypes = {
    '.css': 'text/css; charset=utf-8',
    '.gif': 'image/gif',
    '.html': 'text/html; charset=utf-8',
    '.ico': 'image/x-icon',
    '.jpeg': 'image/jpeg',
    '.jpg': 'image/jpeg',
    '.js': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.svg': 'image/svg+xml',
    '.webp': 'image/webp'
};

function sendJson(response, statusCode, data) {
    response.writeHead(statusCode, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
    });
    response.end(JSON.stringify(data));
}

function sendText(response, statusCode, text) {
    response.writeHead(statusCode, {
        'Content-Type': 'text/plain; charset=utf-8'
    });
    response.end(text);
}

async function readJsonBody(request) {
    const chunks = [];
    let size = 0;

    for await (const chunk of request) {
        size += chunk.length;

        if (size > MAX_BODY_SIZE) {
            const error = new Error('Payload muito grande.');
            error.statusCode = 413;
            throw error;
        }

        chunks.push(chunk);
    }

    if (!chunks.length) return {};

    try {
        return JSON.parse(Buffer.concat(chunks).toString('utf8'));
    } catch (error) {
        error.statusCode = 400;
        error.message = 'JSON invalido.';
        throw error;
    }
}

function cleanSingleLine(value, maxLength) {
    return String(value || '')
        .trim()
        .replace(/\s+/g, ' ')
        .slice(0, maxLength);
}

function cleanMessage(value) {
    return String(value || '')
        .trim()
        .replace(/\r\n/g, '\n')
        .replace(/\n{4,}/g, '\n\n\n')
        .slice(0, 2000);
}

function validateMessage(payload) {
    const message = {
        name: cleanSingleLine(payload.name, 80),
        email: cleanSingleLine(payload.email, 120).toLowerCase(),
        subject: cleanSingleLine(payload.subject, 120),
        message: cleanMessage(payload.message)
    };
    const emailIsValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(message.email);

    if (!message.name || !emailIsValid || !message.subject || !message.message) {
        const error = new Error('Preencha nome, email, assunto e mensagem corretamente.');
        error.statusCode = 422;
        throw error;
    }

    return message;
}

async function ensureStorage() {
    await fsp.mkdir(PRIVATE_DIR, { recursive: true });

    try {
        await fsp.access(MESSAGES_FILE);
    } catch (error) {
        await fsp.writeFile(MESSAGES_FILE, '[]\n', 'utf8');
    }
}

async function loadMessages() {
    await ensureStorage();

    try {
        const content = await fsp.readFile(MESSAGES_FILE, 'utf8');
        const messages = JSON.parse(content);
        return Array.isArray(messages) ? messages : [];
    } catch (error) {
        return [];
    }
}

async function saveMessages(messages) {
    await ensureStorage();

    const tempFile = `${MESSAGES_FILE}.tmp`;
    await fsp.writeFile(tempFile, `${JSON.stringify(messages, null, 2)}\n`, 'utf8');
    await fsp.rename(tempFile, MESSAGES_FILE);
}

function createSession() {
    const token = crypto.randomBytes(32).toString('hex');
    sessions.set(token, Date.now() + SESSION_TIME);
    return token;
}

function getBearerToken(request) {
    const authorization = request.headers.authorization || '';
    const [type, token] = authorization.split(' ');

    return type === 'Bearer' ? token : '';
}

function isAuthorized(request) {
    const token = getBearerToken(request);
    const expiresAt = sessions.get(token);

    if (!token || !expiresAt || expiresAt < Date.now()) {
        sessions.delete(token);
        return false;
    }

    sessions.set(token, Date.now() + SESSION_TIME);
    return true;
}

function resolveStaticPath(urlPathname) {
    let pathname;

    try {
        pathname = decodeURIComponent(urlPathname);
    } catch (error) {
        return null;
    }

    if (pathname === '/') pathname = '/index.html';
    if (pathname === '/admin') pathname = '/admin.html';
    if (pathname.startsWith('/private/') || pathname.startsWith('/js/')) return null;

    const filePath = path.resolve(ROOT_DIR, `.${pathname}`);
    const isInsideRoot = filePath === ROOT_DIR || filePath.startsWith(`${ROOT_DIR}${path.sep}`);

    return isInsideRoot ? filePath : null;
}

async function serveStatic(request, response, pathname) {
    const filePath = resolveStaticPath(pathname);

    if (!filePath) {
        sendText(response, 404, 'Arquivo nao encontrado.');
        return;
    }

    try {
        const stats = await fsp.stat(filePath);

        if (!stats.isFile()) {
            sendText(response, 404, 'Arquivo nao encontrado.');
            return;
        }

        const contentType = mimeTypes[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
        response.writeHead(200, {
            'Content-Type': contentType,
            'Cache-Control': 'public, max-age=300'
        });

        if (request.method === 'HEAD') {
            response.end();
            return;
        }

        fs.createReadStream(filePath).pipe(response);
    } catch (error) {
        sendText(response, 404, 'Arquivo nao encontrado.');
    }
}

async function handleMessageCreate(request, response) {
    const payload = await readJsonBody(request);
    const cleanPayload = validateMessage(payload);
    const messages = await loadMessages();
    const newMessage = {
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        ...cleanPayload
    };

    messages.unshift(newMessage);
    await saveMessages(messages.slice(0, 200));
    sendJson(response, 201, { message: 'Mensagem recebida.', item: newMessage });
}

async function handleLogin(request, response) {
    const payload = await readJsonBody(request);
    const username = cleanSingleLine(payload.username, 80);
    const password = String(payload.password || '');

    if (username !== ADMIN_USER || password !== ADMIN_PASSWORD) {
        sendJson(response, 401, { error: 'Credenciais invalidas.' });
        return;
    }

    sendJson(response, 200, { accessToken: createSession() });
}

async function handleAdminMessages(request, response) {
    if (!isAuthorized(request)) {
        sendJson(response, 401, { error: 'Sessao invalida.' });
        return;
    }

    sendJson(response, 200, { messages: await loadMessages() });
}

function handleLogout(request, response) {
    const token = getBearerToken(request);

    if (token) sessions.delete(token);

    sendJson(response, 200, { message: 'Sessao encerrada.' });
}

async function routeRequest(request, response) {
    const requestUrl = new URL(request.url, `http://${request.headers.host || HOST}`);
    const { pathname } = requestUrl;

    if (request.method === 'GET' && pathname === '/favicon.ico') {
        response.writeHead(204);
        response.end();
        return;
    }

    if (request.method === 'POST' && pathname === '/api/messages') {
        await handleMessageCreate(request, response);
        return;
    }

    if (request.method === 'POST' && pathname === '/api/login') {
        await handleLogin(request, response);
        return;
    }

    if (request.method === 'GET' && pathname === '/api/admin/messages') {
        await handleAdminMessages(request, response);
        return;
    }

    if (request.method === 'POST' && pathname === '/api/logout') {
        handleLogout(request, response);
        return;
    }

    if (request.method === 'GET' || request.method === 'HEAD') {
        await serveStatic(request, response, pathname);
        return;
    }

    sendJson(response, 405, { error: 'Metodo nao permitido.' });
}

const server = http.createServer((request, response) => {
    routeRequest(request, response).catch((error) => {
        const statusCode = error.statusCode || 500;
        const message = statusCode === 500 ? 'Erro interno do servidor.' : error.message;
        sendJson(response, statusCode, { error: message });
    });
});

server.listen(PORT, HOST, () => {
    console.log(`Portfolio rodando em http://${HOST}:${PORT}`);
    console.log(`Admin: http://${HOST}:${PORT}/admin.html`);
    console.log(`Login admin padrao: ${ADMIN_USER} / ${ADMIN_PASSWORD}`);
});

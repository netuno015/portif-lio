document.addEventListener('DOMContentLoaded', () => {
    let accessToken = sessionStorage.getItem('portfolioAdminToken') || '';

    const loginForm = document.querySelector('#admin-login-form');
    const loginPanel = document.querySelector('#login-panel') || loginForm;
    const messagesPanel = document.querySelector('#messages-panel');
    const adminMessage = document.querySelector('#admin-message');
    const messagesList = document.querySelector('#messages-list');
    const logoutButton = document.querySelector('#logout-button');
    const refreshButton = document.querySelector('#refresh-button');

    function setAdminMessage(text, status = 'info') {
        if (!adminMessage) return;

        adminMessage.textContent = text;
        adminMessage.dataset.status = status;
    }

    function showPanel(isLoggedIn) {
        if (loginPanel) loginPanel.hidden = isLoggedIn;
        if (messagesPanel) messagesPanel.hidden = !isLoggedIn;
    }

    function renderMessages(messages) {
        if (!messagesList) return;

        messagesList.textContent = '';

        if (!messages.length) {
            const empty = document.createElement('p');
            empty.className = 'empty-state';
            empty.textContent = 'Nenhuma mensagem recebida ainda.';
            messagesList.append(empty);
            return;
        }

        messages.forEach((message) => {
            const card = document.createElement('article');
            const subject = document.createElement('strong');
            const time = document.createElement('time');
            const body = document.createElement('p');
            const footer = document.createElement('footer');
            const name = document.createElement('span');
            const email = document.createElement('a');

            card.className = 'message-card';
            subject.textContent = message.subject || 'Sem assunto';
            time.dateTime = message.createdAt;
            time.textContent = new Date(message.createdAt).toLocaleString('pt-BR');
            body.textContent = message.message || '';
            name.textContent = message.name || 'Sem nome';
            email.textContent = message.email || 'Sem email';
            email.href = `mailto:${message.email || ''}`;

            footer.append(name, email);
            card.append(subject, time, body, footer);
            messagesList.append(card);
        });
    }

    async function requestJson(url, options = {}) {
        const response = await fetch(url, {
            ...options,
            headers: {
                ...(options.headers || {}),
                ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {})
            }
        });
        const isJson = response.headers.get('content-type')?.includes('application/json');
        const data = isJson ? await response.json() : {};

        if (!response.ok) {
            throw new Error(data.error || 'Nao foi possivel concluir a acao.');
        }

        return data;
    }

    async function loadMessages() {
        const data = await requestJson('/api/admin/messages');
        renderMessages(data.messages || []);
        setAdminMessage('Mensagens carregadas.', 'success');
    }

    loginForm?.addEventListener('submit', async (event) => {
        event.preventDefault();

        const submitButton = loginForm.querySelector('button[type="submit"]');
        const formData = new FormData(loginForm);

        setAdminMessage('Validando acesso...', 'info');
        if (submitButton) submitButton.disabled = true;

        try {
            const data = await requestJson('/api/login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(Object.fromEntries(formData.entries()))
            });

            accessToken = data.accessToken;
            sessionStorage.setItem('portfolioAdminToken', accessToken);
            loginForm.reset();
            showPanel(true);
            await loadMessages();
        } catch (error) {
            setAdminMessage('Credenciais invalidas.', 'error');
        } finally {
            if (submitButton) submitButton.disabled = false;
        }
    });

    refreshButton?.addEventListener('click', async () => {
        setAdminMessage('Atualizando mensagens...', 'info');
        if (refreshButton) refreshButton.disabled = true;

        try {
            await loadMessages();
        } catch (error) {
            setAdminMessage('Sessao expirada. Faca login novamente.', 'error');
            accessToken = '';
            sessionStorage.removeItem('portfolioAdminToken');
            showPanel(false);
        } finally {
            if (refreshButton) refreshButton.disabled = false;
        }
    });

    logoutButton?.addEventListener('click', async () => {
        try {
            await requestJson('/api/logout', { method: 'POST' });
        } catch (error) {
            // Mesmo sem resposta do servidor, o token local deve sair da sessao.
        }

        accessToken = '';
        sessionStorage.removeItem('portfolioAdminToken');
        messagesList.textContent = '';
        showPanel(false);
        setAdminMessage('Sessao encerrada.', 'info');
    });

    if (accessToken) {
        showPanel(true);
        loadMessages().catch(() => {
            accessToken = '';
            sessionStorage.removeItem('portfolioAdminToken');
            showPanel(false);
            setAdminMessage('Faca login para ver as mensagens.', 'info');
        });
    } else {
        showPanel(false);
    }
});

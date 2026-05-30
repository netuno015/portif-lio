document.addEventListener('DOMContentLoaded', () => {
    const menuButton = document.querySelector('.menu-toggle');
    const navigation = document.querySelector('nav');
    const navLinks = document.querySelectorAll('nav a[href^="#"]');
    const typedRole = document.querySelector('#typed-role');
    const hireButton = document.querySelector('#hire-button');
    const serviceCards = document.querySelectorAll('.service-card');
    const serviceTitle = document.querySelector('#service-title');
    const serviceDescription = document.querySelector('#service-description');
    const serviceList = document.querySelector('#service-list');
    const skillItems = document.querySelectorAll('.skill-item');
    const contactForm = document.querySelector('#contact-form');
    const formMessage = document.querySelector('#form-message');
    const contactNameInput = document.querySelector('#name');

    const roles = ['Web Developer', 'UI/UX Designer', 'Full Stack Dev', 'Programador', 'Freelancer'];
    const services = {
        websites: {
            title: 'Websites',
            description: 'Desenvolvimento de sites pessoais, portfolios e paginas institucionais com estrutura clara, visual profissional e codigo organizado.',
            items: ['Estrutura com HTML semantico', 'Estilo moderno com CSS responsivo', 'Interacoes leves com JavaScript']
        },
        design: {
            title: 'UI Design',
            description: 'Criacao de telas com identidade visual, hierarquia de informacao e componentes que deixam o site mais bonito e facil de navegar.',
            items: ['Paleta de cores e tipografia', 'Cards, botoes e secoes bem organizadas', 'Experiencia pensada para o usuario']
        },
        responsive: {
            title: 'Responsivo',
            description: 'Adaptacao do layout para diferentes tamanhos de tela, mantendo leitura confortavel e navegacao simples em qualquer dispositivo.',
            items: ['Menu mobile funcional', 'Grades flexiveis para cards', 'Ajustes de espacamento e tamanho']
        }
    };

    let roleIndex = 0;
    let letterIndex = 0;
    let isDeleting = false;
    let messageTimer;

    function setMenuIcon(isOpen) {
        if (!menuButton) return;

        menuButton.setAttribute('aria-expanded', String(isOpen));
        menuButton.innerHTML = isOpen
            ? '<i class="fa-solid fa-xmark"></i>'
            : '<i class="fa-solid fa-bars"></i>';
    }

    function toggleMenu() {
        if (!navigation) return;

        const isOpen = navigation.classList.toggle('active');
        setMenuIcon(isOpen);
    }

    function closeMenu() {
        if (!navigation) return;

        navigation.classList.remove('active');
        setMenuIcon(false);
    }

    function typeRole() {
        if (!typedRole) return;

        const currentRole = roles[roleIndex];
        letterIndex += isDeleting ? -1 : 1;
        typedRole.textContent = currentRole.slice(0, letterIndex);

        if (!isDeleting && letterIndex === currentRole.length) {
            isDeleting = true;
            setTimeout(typeRole, 1200);
            return;
        }

        if (isDeleting && letterIndex === 0) {
            isDeleting = false;
            roleIndex = (roleIndex + 1) % roles.length;
        }

        setTimeout(typeRole, isDeleting ? 55 : 95);
    }

    function updateActiveLink() {
        const scrollPosition = window.scrollY + 160;

        navLinks.forEach((link) => {
            const sectionId = link.getAttribute('href');
            const section = sectionId ? document.querySelector(sectionId) : null;

            if (!section) return;

            const isCurrentSection =
                scrollPosition >= section.offsetTop &&
                scrollPosition < section.offsetTop + section.offsetHeight;

            link.classList.toggle('active', isCurrentSection);
        });
    }

    function focusContact(event) {
        event.preventDefault();

        const contactSection = document.querySelector('#contact');
        contactSection?.scrollIntoView({ behavior: 'smooth' });

        window.setTimeout(() => {
            contactNameInput?.focus();
        }, 600);
    }

    function updateServiceDetails(serviceKey) {
        const selectedService = services[serviceKey];

        if (!selectedService || !serviceTitle || !serviceDescription || !serviceList) return;

        serviceTitle.textContent = selectedService.title;
        serviceDescription.textContent = selectedService.description;
        serviceList.replaceChildren(
            ...selectedService.items.map((item) => {
                const listItem = document.createElement('li');
                listItem.textContent = item;
                return listItem;
            })
        );
    }

    function animateSkills() {
        skillItems.forEach((skill) => {
            const progress = skill.querySelector('.skill-bar span');
            const level = Number(skill.dataset.level) || 0;

            if (progress) {
                progress.style.width = `${Math.min(Math.max(level, 0), 100)}%`;
            }
        });
    }

    function showFormMessage(text, status = 'info') {
        if (!formMessage) return;

        window.clearTimeout(messageTimer);
        formMessage.textContent = text;
        formMessage.dataset.status = status;

        messageTimer = window.setTimeout(() => {
            formMessage.textContent = '';
            delete formMessage.dataset.status;
        }, 5000);
    }

    async function handleContactSubmit(event) {
        event.preventDefault();

        if (!contactForm) return;

        const submitButton = contactForm.querySelector('button[type="submit"]');
        const formData = new FormData(contactForm);
        const messageData = Object.fromEntries(formData.entries());

        showFormMessage('Enviando mensagem...', 'info');
        if (submitButton) submitButton.disabled = true;

        try {
            const response = await fetch('/api/messages', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(messageData)
            });
            const isJson = response.headers.get('content-type')?.includes('application/json');
            const result = isJson ? await response.json() : {};

            if (!response.ok) {
                throw new Error(result.error || 'Nao foi possivel enviar a mensagem.');
            }

            showFormMessage('Mensagem enviada. Em breve entro em contato.', 'success');
            contactForm.reset();
        } catch (error) {
            showFormMessage('Abra o site pelo servidor local para enviar mensagens.', 'error');
        } finally {
            if (submitButton) submitButton.disabled = false;
        }
    }

    menuButton?.addEventListener('click', toggleMenu);
    hireButton?.addEventListener('click', focusContact);
    contactForm?.addEventListener('submit', handleContactSubmit);
    window.addEventListener('scroll', updateActiveLink, { passive: true });

    navLinks.forEach((link) => {
        link.addEventListener('click', closeMenu);
    });

    serviceCards.forEach((card) => {
        card.addEventListener('click', () => {
            serviceCards.forEach((serviceCard) => serviceCard.classList.remove('active'));
            card.classList.add('active');
            updateServiceDetails(card.dataset.service);
        });
    });

    if ('IntersectionObserver' in window && skillItems.length > 0) {
        const skillsObserver = new IntersectionObserver((entries, observer) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    animateSkills();
                    observer.disconnect();
                }
            });
        }, { threshold: 0.35 });

        const skillsSection = document.querySelector('#skills');

        if (skillsSection) {
            skillsObserver.observe(skillsSection);
        }
    } else {
        animateSkills();
    }

    typeRole();
    updateActiveLink();
});

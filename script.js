// Firebase configuration
const firebaseConfig = {
    apiKey: "AIzaSyDh9cpgXnldh9WriC8fg08scKn8llgPUiU",
    authDomain: "sriyanchatbot.firebaseapp.com",
    projectId:  "sriyanchatbot",
    storageBucket: "sriyanchatbot.appspot.com",
    messagingSenderId:  "295787860335",
    appId: "1:295787860335:web:f4dc1d9ce4e5591052189a",
};

// Initialize Firebase
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();

// DOM elements
const loadingContainer = document.getElementById('loading-container');
const loginContainer = document.getElementById('login-container');
const signupContainer = document.getElementById('signup-container');
const chatContainer = document.getElementById('chat-container');
const loginForm = document.getElementById('login-form');
const signupForm = document.getElementById('signup-form');
const loginLink = document.getElementById('login-link');
const signupLink = document.getElementById('signup-link');
const settingsButton = document.getElementById('settings-button');
const settingsPanel = document.getElementById('settings-panel');
const logoutButton = document.getElementById('logout-button');
const chatMessages = document.getElementById('chat-messages');
const messageInput = document.getElementById('message-input');
const micButton = document.getElementById('mic-button');
const sendButton = document.getElementById('send-button');
const loginNameInput = document.getElementById('login-name');
const loginDobInput = document.getElementById('login-dob');
const signupNameInput = document.getElementById('signup-name');
const signupDobInput = document.getElementById('signup-dob');
const loginStatus = document.getElementById('login-status');
const signupStatus = document.getElementById('signup-status');
const loginError = document.getElementById('login-error');
const signupError = document.getElementById('signup-error');
const loginButton = loginForm.querySelector('button[type="submit"]');
const signupButton = signupForm.querySelector('button[type="submit"]');
let greetedUserId = null;
let delayNextChatOpen = false;
let chatOpenTimer = null;
let recognition = null;
let isListening = false;

function showError(element, message) {
    element.textContent = message;
}

function showStatus(element, message) {
    element.textContent = message;
}

function getAuthErrorMessage(error) {
    const messages = {
        'auth/email-already-in-use': 'This email already has an account. Try logging in instead.',
        'auth/invalid-email': 'Enter a valid email address.',
        'auth/invalid-login-credentials': 'Email or password is incorrect.',
        'auth/network-request-failed': 'Network error. Check your connection and try again.',
        'auth/operation-not-allowed': 'Email/password login is not enabled in Firebase Authentication.',
        'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.',
        'auth/unauthorized-domain': 'This domain is not authorized in Firebase Authentication settings.',
        'auth/user-not-found': 'No account found for this email. Sign up first.',
        'auth/weak-password': 'Password must be at least 6 characters.',
        'auth/wrong-password': 'Email or password is incorrect.',
    };

    return messages[error.code] || error.message || 'Something went wrong. Please try again.';
}

function setButtonLoading(button, isLoading, loadingText) {
    if (!button.dataset.defaultText) {
        button.dataset.defaultText = button.textContent;
    }

    button.disabled = isLoading;
    button.textContent = isLoading ? loadingText : button.dataset.defaultText;
}

function speakText(text) {
    if (!('speechSynthesis' in window)) {
        return;
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-US';
    utterance.rate = 0.95;
    utterance.pitch = 1;
    window.speechSynthesis.speak(utterance);
}

function setupSpeechRecognition() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
        micButton.disabled = true;
        micButton.title = 'Speech recognition is not supported in this browser.';
        return;
    }

    recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.continuous = false;

    recognition.addEventListener('start', () => {
        isListening = true;
        micButton.classList.add('is-listening');
        micButton.textContent = '■';
        micButton.setAttribute('aria-label', 'Stop microphone');
    });

    recognition.addEventListener('end', () => {
        isListening = false;
        micButton.classList.remove('is-listening');
        micButton.textContent = '🎙';
        micButton.setAttribute('aria-label', 'Use microphone');
    });

    recognition.addEventListener('result', (event) => {
        const transcript = event.results[0][0].transcript.trim();

        if (transcript) {
            messageInput.value = transcript;
            sendMessage();
        }
    });

    recognition.addEventListener('error', (event) => {
        addMessage(`Microphone error: ${event.error}.`);
    });
}

function getUserNameKey(user) {
    return `chatbotName:${user.uid}`;
}

function getUserDobKey(user) {
    return `chatbotDob:${user.uid}`;
}

function getSavedName(user) {
    return user ? localStorage.getItem(getUserNameKey(user)) : null;
}

function getSavedDob(user) {
    return user ? localStorage.getItem(getUserDobKey(user)) : null;
}

function saveUserName(user, name) {
    localStorage.setItem(getUserNameKey(user), name);
}

function saveUserDob(user, dob) {
    localStorage.setItem(getUserDobKey(user), dob);
}

function saveUserProfile(user, name, dob) {
    const cleanedName = cleanName(name);
    let savedProfile = false;

    if (cleanedName) {
        saveUserName(user, cleanedName);
        savedProfile = true;
    }

    if (dob) {
        saveUserDob(user, dob);
        savedProfile = true;
    }

    return savedProfile;
}

function cleanName(name) {
    return name
        .replace(/^my name is\s+/i, '')
        .replace(/^i am\s+/i, '')
        .replace(/^i'm\s+/i, '')
        .trim()
        .slice(0, 40);
}

function openChat(user, delay = false) {
    clearTimeout(chatOpenTimer);

    const show = () => {
        showChat();
        showWelcomeMessage(user);
    };

    if (delay) {
        chatOpenTimer = setTimeout(show, 2000);
        return;
    }

    show();
}

// Auth state observer
auth.onAuthStateChanged((user) => {
    if (user) {
        // User is signed in
        openChat(user, delayNextChatOpen);
        delayNextChatOpen = false;
    } else {
        // User is signed out
        clearTimeout(chatOpenTimer);
        delayNextChatOpen = false;
        greetedUserId = null;
        chatMessages.innerHTML = '';
        showLogin();
    }
});

// Show login form
function showLogin() {
    loadingContainer.style.display = 'none';
    loginContainer.style.display = 'block';
    signupContainer.style.display = 'none';
    chatContainer.style.display = 'none';
    showStatus(loginStatus, '');
    showStatus(signupStatus, '');
    loginError.textContent = '';
    signupError.textContent = '';
}

// Show signup form
function showSignup() {
    loadingContainer.style.display = 'none';
    loginContainer.style.display = 'none';
    signupContainer.style.display = 'block';
    chatContainer.style.display = 'none';
    showStatus(loginStatus, '');
    showStatus(signupStatus, '');
    loginError.textContent = '';
    signupError.textContent = '';
}

// Show chat interface
function showChat() {
    loadingContainer.style.display = 'none';
    loginContainer.style.display = 'none';
    signupContainer.style.display = 'none';
    chatContainer.style.display = 'block';
    closeSettingsMenu();
    showStatus(loginStatus, '');
    showStatus(signupStatus, '');
    loginError.textContent = '';
    signupError.textContent = '';
    messageInput.focus();
}

function closeSettingsMenu() {
    settingsPanel.classList.remove('is-open');
    settingsButton.setAttribute('aria-expanded', 'false');
}

function toggleSettingsMenu() {
    const isOpen = settingsPanel.classList.toggle('is-open');
    settingsButton.setAttribute('aria-expanded', String(isOpen));
}

function showWelcomeMessage(user) {
    if (!user || greetedUserId === user.uid) {
        return;
    }

    greetedUserId = user.uid;
    chatMessages.innerHTML = '';
    const savedName = getSavedName(user);
    const greetingName = savedName || user.email;

    addMessage(`Welcome back, ${greetingName}!`);
    speakText(`Welcome back, ${greetingName}!`);
}

// Login form submit
loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    const name = cleanName(loginNameInput.value);
    const dob = loginDobInput.value;

    if (!name || !dob || !email || !password) {
        showStatus(loginStatus, '');
        showError(loginError, 'Please enter your name, date of birth, email, and password.');
        return;
    }

    try {
        delayNextChatOpen = true;
        setButtonLoading(loginButton, true, 'Logging in...');
        const credential = await auth.signInWithEmailAndPassword(email, password);
        if (saveUserProfile(credential.user, name, dob)) {
            greetedUserId = null;
        }
        loginForm.reset();
        showStatus(loginStatus, 'Please wait... opening chat in 2 seconds.');
        showError(loginError, '');
    } catch (error) {
        delayNextChatOpen = false;
        showStatus(loginStatus, '');
        showError(loginError, getAuthErrorMessage(error));
        console.error('Login error:', error);
    } finally {
        setButtonLoading(loginButton, false);
    }
});

// Signup form submit
signupForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('signup-email').value.trim();
    const password = document.getElementById('signup-password').value;
    const name = cleanName(signupNameInput.value);
    const dob = signupDobInput.value;

    if (!name || !dob || !email || !password) {
        showStatus(signupStatus, '');
        showError(signupError, 'Please enter your name, date of birth, email, and password.');
        return;
    }

    try {
        delayNextChatOpen = true;
        setButtonLoading(signupButton, true, 'Signing up...');
        const credential = await auth.createUserWithEmailAndPassword(email, password);
        saveUserProfile(credential.user, name, dob);
        greetedUserId = null;
        signupForm.reset();
        showStatus(signupStatus, 'Please wait... opening chat in 2 seconds.');
        showError(signupError, '');
    } catch (error) {
        delayNextChatOpen = false;
        showStatus(signupStatus, '');
        showError(signupError, getAuthErrorMessage(error));
        console.error('Signup error:', error);
    } finally {
        setButtonLoading(signupButton, false);
    }
});

// Toggle between login and signup
signupLink.addEventListener('click', (e) => {
    e.preventDefault();
    showSignup();
});

loginLink.addEventListener('click', (e) => {
    e.preventDefault();
    showLogin();
});

settingsButton.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleSettingsMenu();
});

settingsPanel.addEventListener('click', (e) => {
    e.stopPropagation();
});

micButton.addEventListener('click', () => {
    if (!recognition) {
        addMessage('Speech recognition is not supported in this browser.');
        return;
    }

    if (isListening) {
        recognition.stop();
        return;
    }

    recognition.start();
});

document.addEventListener('click', (e) => {
    if (!settingsPanel.contains(e.target) && e.target !== settingsButton) {
        closeSettingsMenu();
    }
});

// Logout
logoutButton.addEventListener('click', async () => {
    try {
        logoutButton.disabled = true;
        logoutButton.textContent = 'Logging out...';
        closeSettingsMenu();
        await auth.signOut();
    } catch (error) {
        console.error('Logout error:', error);
    } finally {
        logoutButton.disabled = false;
        logoutButton.textContent = 'Logout';
    }
});

// Chat functionality
function addMessage(message, isUser = false) {
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${isUser ? 'user-message' : 'bot-message'}`;
    messageDiv.textContent = message;
    chatMessages.appendChild(messageDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function getMathAnswer(message) {
    const mathExpression = message
        .replace(/what is|calculate|solve|equals|=/gi, '')
        .replace(/plus/gi, '+')
        .replace(/minus/gi, '-')
        .replace(/times|multiplied by|x/gi, '*')
        .replace(/divided by|over/gi, '/')
        .trim();

    if (!/^[\d\s+\-*/().]+$/.test(mathExpression) || !/\d\s*[+\-*/]\s*\d/.test(mathExpression)) {
        return null;
    }

    try {
        const result = Function(`"use strict"; return (${mathExpression});`)();
        return Number.isFinite(result) ? `The answer is ${result}.` : null;
    } catch (error) {
        return null;
    }
}

function getBotResponse(userMessage) {
    const message = userMessage.toLowerCase().trim();
    const currentUser = auth.currentUser;
    const mathAnswer = getMathAnswer(message);

    if (mathAnswer) {
        return mathAnswer;
    }

    if (message.includes('time')) {
        return `The time is ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`;
    }

    if (message.includes('date') || message.includes('day')) {
        return `Today is ${new Date().toLocaleDateString([], {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
        })}.`;
    }

    if (message.includes('population')) {
        if (message.includes('india')) {
            return 'India has about 1.48 billion people in 2026.';
        }

        if (message.includes('world')) {
            return 'The world population is about 8.3 billion people in 2026.';
        }

        return 'I know a few population estimates. Try asking "what is the population of India" or "what is the world population".';
    }

    if (message.includes('hello') || message.includes('hi') || message.includes('hey')) {
        return 'Hello! How can I help you today?';
    }

    if (message.includes('how are you')) {
        return 'I\'m doing well, thank you for asking! How about you?';
    }

    if (message.includes('bye') || message.includes('goodbye')) {
        return 'Goodbye! Have a great day!';
    }

    if (message.includes('my name') || message.includes('who am i')) {
        const savedName = getSavedName(currentUser);

        if (savedName) {
            return `Your name is ${savedName}.`;
        }

        if (currentUser) {
            return 'I do not know your name yet. Enter your name in the login form before logging in.';
        }

        return 'I do not know your name yet.';
    }

    if (message.includes('birth') || message.includes('dob')) {
        const savedDob = getSavedDob(currentUser);

        if (savedDob) {
            return `Your date of birth is ${savedDob}.`;
        }

        if (currentUser) {
            return 'I do not know your date of birth yet. Enter it in the login form before logging in.';
        }

        return 'I do not know your date of birth yet.';
    }

    if (message.includes('my email')) {
        return currentUser?.email
            ? `You are logged in as ${currentUser.email}.`
            : 'I cannot see your account details right now.';
    }

    if (message.includes('your name') || message.includes('who are you')) {
        return 'I\'m Terra, your chatbot.';
    }

    if (message.includes('help') || message.includes('what can you do')) {
        return 'You can ask Terra for the time, date, simple math, population of India/world, your logged-in email, greetings, and basic chatbot questions.';
    }

    if (message.includes('thank')) {
        return 'You\'re welcome!';
    }

    return 'I am Terra, a small built-in chatbot, so I only know some topics: time, date, simple math, India/world population, greetings, and your logged-in email.';
}

// Send message
function sendMessage() {
    const message = messageInput.value.trim();
    if (message) {
        addMessage(message, true);
        messageInput.value = '';

        // Simulate bot response after a short delay
        setTimeout(() => {
            const botResponse = getBotResponse(message);
            addMessage(botResponse);
            speakText(botResponse);
        }, 500);
    }
}

setupSpeechRecognition();
sendButton.addEventListener('click', sendMessage);
messageInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        sendMessage();
    }
});

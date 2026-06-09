/* ========================================
   DentOS — Patient Engagement Chatbot
   Embeddable chatbot for dental practices
   ======================================== */

class DentosChatbot {
    constructor(config) {
        this.config = config || dentosChatbotConfig;
        this.isOpen = false;
        this.currentState = 'START';
        this.userData = {};
        this.init();
    }

    init() {
        this.createUI();
        this.addEventListeners();
        this.renderMessage("bot", `Hello! Welcome to ${this.config.practiceName}. How can I help you today?`, [
            { text: "📅 Book Appointment", value: "BOOK_START" },
            { text: "❓ Ask a Question", value: "FAQ_START" },
            { text: "📋 Patient Intake", value: "INTAKE_START" }
        ]);
    }

    createUI() {
        const container = document.createElement('div');
        container.id = 'dentos-chatbot-container';
        container.innerHTML = `
            <button id="dentos-chatbot-button" aria-label="Open chat assistant">💬</button>
            <div id="dentos-chatbot-window">
                <div id="dentos-chatbot-header">
                    <span>${this.config.practiceName} Assistant</span>
                    <button id="dentos-chatbot-close" aria-label="Close chat">×</button>
                </div>
                <div id="dentos-chatbot-messages"></div>
                <div id="dentos-chatbot-input-area">
                    <input type="text" id="dentos-chatbot-input" placeholder="Type a message...">
                    <button id="dentos-chatbot-send">Send</button>
                </div>
            </div>
        `;
        document.body.appendChild(container);
    }

    addEventListeners() {
        const button = document.getElementById('dentos-chatbot-button');
        const closeBtn = document.getElementById('dentos-chatbot-close');
        const sendBtn = document.getElementById('dentos-chatbot-send');
        const input = document.getElementById('dentos-chatbot-input');

        button.onclick = () => this.toggleWindow();
        closeBtn.onclick = () => this.toggleWindow();
        sendBtn.onclick = () => this.handleUserInput();
        input.onkeypress = (e) => {
            if (e.key === 'Enter') this.handleUserInput();
        };
    }

    toggleWindow() {
        this.isOpen = !this.isOpen;
        const win = document.getElementById('dentos-chatbot-window');
        win.style.display = this.isOpen ? 'flex' : 'none';
        if (this.isOpen) {
            setTimeout(() => {
                document.getElementById('dentos-chatbot-input').focus();
            }, 100);
        }
    }

    renderMessage(sender, text, options = []) {
        const messagesDiv = document.getElementById('dentos-chatbot-messages');
        const messageEl = document.createElement('div');
        messageEl.className = `dentos-message dentos-message-${sender}`;
        messageEl.innerText = text;
        
        messagesDiv.appendChild(messageEl);

        if (options.length > 0) {
            const optionsEl = document.createElement('div');
            optionsEl.className = 'dentos-options';
            options.forEach(opt => {
                const optBtn = document.createElement('button');
                optBtn.className = 'dentos-option-btn';
                optBtn.innerText = opt.text;
                optBtn.onclick = () => this.handleOptionClick(opt);
                optionsEl.appendChild(optBtn);
            });
            messagesDiv.appendChild(optionsEl);
        }

        messagesDiv.scrollTop = messagesDiv.scrollHeight;
    }

    handleOptionClick(option) {
        this.renderMessage("user", option.text);
        this.processState(option.value);
    }

    handleUserInput() {
        const input = document.getElementById('dentos-chatbot-input');
        const text = input.value.trim();
        if (!text) return;

        this.renderMessage("user", text);
        input.value = '';

        this.processInput(text);
    }

    processInput(text) {
        if (this.currentState.startsWith('BOOKING_')) {
            this.handleBookingInput(text);
        } else if (this.currentState.startsWith('INTAKE_')) {
            this.handleIntakeInput(text);
        } else {
            // General FAQ search
            const faq = this.config.faqs.find(f => 
                text.toLowerCase().includes(f.question.toLowerCase()) || 
                f.question.toLowerCase().includes(text.toLowerCase())
            );
            
            if (faq) {
                this.renderMessage("bot", faq.answer);
            } else {
                this.renderMessage("bot", "I'm sorry, I didn't quite catch that. Would you like to:", [
                    { text: "📅 Book Appointment", value: "BOOK_START" },
                    { text: "❓ Ask a Question", value: "FAQ_START" },
                    { text: "📞 Talk to Human", value: "HUMAN" }
                ]);
            }
        }
    }

    processState(state) {
        this.currentState = state;
        switch (state) {
            case 'BOOK_START':
                this.renderMessage("bot", "Great! Let's get you scheduled. What is your full name?");
                this.currentState = 'BOOKING_NAME';
                break;
            case 'FAQ_START':
                this.renderMessage("bot", "What would you like to know about?", [
                    { text: "💰 Insurance", value: "FAQ_INSURANCE" },
                    { text: "🕒 Hours", value: "FAQ_HOURS" },
                    { text: "🦷 Services", value: "FAQ_SERVICES" },
                    { text: "📍 Location", value: "FAQ_LOCATION" }
                ]);
                break;
            case 'FAQ_INSURANCE':
                this.renderMessage("bot", `We accept the following insurance: ${this.config.insurance.join(', ')}.`);
                break;
            case 'FAQ_HOURS':
                this.renderMessage("bot", `Our hours are: ${this.config.hours}.`);
                break;
            case 'FAQ_SERVICES':
                this.renderMessage("bot", `We offer: ${this.config.services.join(', ')}.`);
                break;
            case 'FAQ_LOCATION':
                this.renderMessage("bot", `We're located at: ${this.config.address}.`);
                break;
            case 'INTAKE_START':
                this.renderMessage("bot", "Let's collect some info before your visit. Have you visited us before?", [
                    { text: "Yes, I'm returning", value: "INTAKE_OLD" },
                    { text: "No, first time", value: "INTAKE_NEW" }
                ]);
                break;
            case 'INTAKE_OLD':
                this.renderMessage("bot", "Welcome back! We look forward to seeing you again.");
                this.currentState = 'START';
                break;
            case 'INTAKE_NEW':
                this.renderMessage("bot", "Welcome! What is your date of birth? (MM/DD/YYYY)");
                this.currentState = 'INTAKE_DOB';
                break;
            case 'FOLLOW_UP_YES':
                this.renderMessage("bot", "Great! We'll send that to your email shortly.");
                break;
            case 'FOLLOW_UP_NO':
                this.renderMessage("bot", "No problem. We look forward to seeing you!");
                break;
            case 'HUMAN':
                this.renderMessage("bot", `Please call us at ${this.config.phone} to speak with our receptionist.`);
                break;
        }
    }

    handleBookingInput(text) {
        if (this.currentState === 'BOOKING_NAME') {
            this.userData.name = text;
            this.renderMessage("bot", `Thanks, ${text}! What is your phone number?`);
            this.currentState = 'BOOKING_PHONE';
        } else if (this.currentState === 'BOOKING_PHONE') {
            this.userData.phone = text;
            this.renderMessage("bot", "And what date/time would you prefer? (e.g. Next Tuesday morning)");
            this.currentState = 'BOOKING_TIME';
        } else if (this.currentState === 'BOOKING_TIME') {
            this.userData.time = text;
            this.renderMessage("bot", `Perfect! We've received your request for ${text}. We'll call you at ${this.userData.phone} to confirm.`);
            this.currentState = 'START';
            console.log("Booking data:", this.userData);
            
            // Simulated Automated Follow-up
            setTimeout(() => {
                this.renderMessage("bot", "Hi again! Just a quick follow-up: Would you like us to send you a calendar invite for your requested time?", [
                    { text: "Yes, please", value: "FOLLOW_UP_YES" },
                    { text: "No thanks", value: "FOLLOW_UP_NO" }
                ]);
            }, 5000);
        }
    }

    handleIntakeInput(text) {
        if (this.currentState === 'INTAKE_DOB') {
            this.userData.dob = text;
            this.renderMessage("bot", "Do you have any known allergies?");
            this.currentState = 'INTAKE_ALLERGIES';
        } else if (this.currentState === 'INTAKE_ALLERGIES') {
            this.userData.allergies = text;
            this.renderMessage("bot", "Thank you! Your intake information has been recorded. We look forward to meeting you!");
            this.currentState = 'START';
            console.log("Intake data:", this.userData);

            // Simulated Automated Follow-up
            setTimeout(() => {
                this.renderMessage("bot", "We've reviewed your intake form. Everything looks good! Is there anything else we should know before your visit?");
            }, 3000);
        }
    }
}
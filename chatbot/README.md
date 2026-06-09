# DentOS Patient Engagement Chatbot

An embeddable, configurable chatbot designed for independent dental practices. Handles appointment bookings, FAQs, and patient intake.

## Features

- **Appointment Booking**: Collects patient name, phone number, and preferred time.
- **FAQ Answering**: Configurable responses for insurance, hours, services, and location.
- **Patient Intake**: Collects pre-visit information like date of birth and allergies.
- **Automated Follow-ups**: Simulated follow-up messages after booking or intake.
- **Embeddable**: Simple JS/CSS snippet can be dropped into any website.
- **Customizable**: Easy to update practice details and FAQ content via a config file.

## Files

- `chatbot.js`: Main logic and state machine.
- `chatbot.css`: Styling for the chat widget.
- `chatbot-config.js`: Configuration object for practice-specific details.
- `index.html`: A demo page showcasing the chatbot in action.

## Installation

1. Upload `chatbot.js`, `chatbot.css`, and `chatbot-config.js` to your web server.
2. Include the CSS and scripts in your HTML:

```html
<link rel="stylesheet" href="chatbot.css">
<script src="chatbot-config.js"></script>
<script src="chatbot.js"></script>
```

3. Initialize the chatbot:

```javascript
document.addEventListener('DOMContentLoaded', () => {
    const chatbot = new DentosChatbot(dentosChatbotConfig);
});
```

## Configuration

Edit `chatbot-config.js` to customize the following:

- `practiceName`: Name of your dental practice.
- `hours`: Your operating hours.
- `services`: List of services offered.
- `insurance`: List of accepted insurance providers.
- `faqs`: Array of question/answer objects for the chatbot to match against.

## Development

The chatbot uses a state-machine approach to manage conversation flows. Data collected (bookings, intake) is currently logged to the console but can be easily integrated with a backend API in `handleBookingInput` and `handleIntakeInput`.

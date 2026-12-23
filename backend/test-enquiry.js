
const API_URL = 'http://localhost:3000/api';

// Paste your student's JWT token here
const STUDENT_TOKEN = 'PASTE_STUDENT_TOKEN_HERE';

const testEnquiry = async () => {
    try {
        const response = await fetch(`${API_URL}/enquiries`, {
            method: 'POST',

            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${STUDENT_TOKEN}`
            },

            body: JSON.stringify({
                pg_id: 1,
                message: 'I want to know about room availability.'
            })
        });

        const result = await response.json();

        console.log('Status:', response.status);
        console.log('Response:', result);

    } catch (error) {
        console.error('Test Error:', error.message);
    }
};

testEnquiry();

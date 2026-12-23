
async function testAuth() {
    // Register
    const registerResponse = await fetch(
        'http://localhost:3000/api/auth/register',
        {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                name: 'Test Owner',
                email: 'newowner2026@example.com',
                password: 'TestPass123',
                role: 'owner'
            })
        }
    );

    console.log('REGISTER:', await registerResponse.json());

    // Login
    const loginResponse = await fetch(
        'http://localhost:3000/api/auth/login',
        {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                email: 'newowner2026@example.com',
                password: 'TestPass123'
            })
        }
    );

    console.log('LOGIN:', await loginResponse.json());
}

testAuth();

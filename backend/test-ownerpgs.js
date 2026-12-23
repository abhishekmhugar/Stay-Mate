
async function testOwnerPgs() {

    // Enter your owner account credentials locally
    const email = 'newowner2026@example.com';
    const password = 'TestPass123';

    try {

        // STEP 1: Login and get JWT token
        const loginResponse = await fetch(
            'http://localhost:3000/api/auth/login',
            {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    email,
                    password
                })
            }
        );

        const loginResult = await loginResponse.json();

        if (!loginResponse.ok) {
            console.log('LOGIN FAILED:', loginResult);
            return;
        }

        const token = loginResult.token;

        console.log('LOGIN SUCCESSFUL');


        // STEP 2: Call GET /api/pgs/my
        const response = await fetch(
            'http://localhost:3000/api/pgs/my',
            {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            }
        );

        const result = await response.json();

        console.log('STATUS:', response.status);
        console.log('OWNER PG LISTINGS:');
        console.log(JSON.stringify(result, null, 2));

    } catch (error) {

        console.error('ERROR:', error);

    }
}

testOwnerPgs();

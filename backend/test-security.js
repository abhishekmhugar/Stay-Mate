
async function testSecurity() {

    const response = await fetch(
        'http://localhost:3000/api/pgs',
        {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({})
        }
    );

    const result = await response.json();

    console.log('STATUS:', response.status);
    console.log('RESPONSE:', result);
}

testSecurity().catch(console.error);

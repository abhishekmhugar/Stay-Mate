
const testPg = async () => {
    try {
        const response = await fetch('http://localhost:3000/api/pgs', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                owner_id: 1,
                pg_name: 'Sunrise PG',
                description: 'A comfortable PG for students',
                pg_type: 'boys',
                state: 'Karnataka',
                city: 'Hubli',
                locality: 'Vidyanagar',
                address: 'Near KLE Technological University',
                pincode: '580031',
                contact_phone: '9876543210',
                monthly_rent: 6000,
                security_deposit: 10000,
                sharing_type: 'double',
                available_rooms: 5,
                food_available: true
            })
        });

        const data = await response.json();

        console.log('Status:', response.status);
        console.log('Response:', data);

    } catch (error) {
        console.error('Error:', error.message);
    }
};

testPg();

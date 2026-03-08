require('dotenv').config();
const { ApiClient } = require('@prokerala/api-client');

const client = new ApiClient(
    process.env.PROKERALA_CLIENT_ID,
    process.env.PROKERALA_CLIENT_SECRET
);

async function testV2() {
    try {
        const datetimeStr = new Date('2026-03-07T12:00:00+05:30').toISOString();
        const response = await client.get('v2/astrology/choghadiya', {
            'ayanamsa': 1,
            'coordinates': '19.0760,72.8777',
            'datetime': datetimeStr
        });

        console.log("Raw Response Keys:", Object.keys(response));
        console.log("Response Data Keys:", Object.keys(response.data));
        console.log(JSON.stringify(response.data, null, 2));

    } catch (e) {
        console.log("ERROR ==>");
        console.error(e.response?.data || e.message);
    }
}

testV2();

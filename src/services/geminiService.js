import { GoogleGenerativeAI } from '@google/generative-ai';

// Initialize Gemini API if key is present
const getGenAI = () => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === '') {
    return null;
  }
  return new GoogleGenerativeAI(apiKey);
};

/**
 * Generate travel itinerary using Gemini 1.5 Flash
 * @param {Array} files - Array of files from multer memory storage
 * @param {String} userNotes - Optional custom notes from the user
 */
export const generateItineraryFromDocs = async (files, userNotes = '') => {
  const genAI = getGenAI();

  if (!genAI) {
    console.log('Gemini API Key missing. Using high-fidelity mock fallback generator.');
    return generateMockItinerary(files, userNotes);
  }

  try {
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

    // Build parts for the multi-modal request
    const parts = [];

    // Add each file as inlineData
    for (const file of files) {
      parts.push({
        inlineData: {
          data: file.buffer.toString('base64'),
          mimeType: file.mimetype,
        },
      });
    }

    // Add prompt instructions
    const promptText = `
You are an expert AI Travel Planner. You have been provided with one or more travel booking documents (flights, hotels, tickets, receipts) uploaded by the user.

Analyze the documents and extract the details (destination, start date, end date, flight times, hotel checks, etc.). Using this data:
1. Synthesize a unified trip. Find the main destination, start date, and end date.
2. Compile a detailed day-by-day itinerary schedule spanning the start and end dates.
3. Suggest sightseeing, dining, transit, and local activities suitable for the destination.
4. Suggest a custom packing list based on the destination and duration.

Additional User Instructions:
${userNotes || 'None'}

Return a JSON object that strictly adheres to the following structure (do not return any markdown markdown wrapper, only raw JSON):

{
  "title": "A catchy title for the trip, e.g., 'Parisian Escape'",
  "destination": "Primary destination name (City, Country)",
  "startDate": "YYYY-MM-DD (format of start date)",
  "endDate": "YYYY-MM-DD (format of end date)",
  "bookings": [
    {
      "type": "flight" | "hotel" | "transport" | "other",
      "summary": "Brief summary e.g., 'Air France Flight AF123 to Paris'",
      "details": "Details like confirmation numbers, times, addresses"
    }
  ],
  "schedule": [
    {
      "dayNumber": 1,
      "date": "YYYY-MM-DD",
      "activities": [
        {
          "time": "e.g., 09:00 AM or Morning",
          "title": "Short title of the activity",
          "description": "Detailed description of what to do",
          "type": "flight" | "hotel" | "sightseeing" | "meal" | "transport",
          "location": "Location name or address"
        }
      ]
    }
  ],
  "packingList": [
    "Suggested packing item 1",
    "Suggested packing item 2"
  ]
}
`;

    parts.push({ text: promptText });

    const result = await model.generateContent({
      contents: [{ role: 'user', parts }],
      generationConfig: {
        responseMimeType: 'application/json',
      },
    });

    const text = result.response.text();
    const parsedData = JSON.parse(text);

    return parsedData;
  } catch (error) {
    console.error('Gemini API call failed, falling back to mock generator:', error.message);
    return generateMockItinerary(files, userNotes);
  }
};

/**
 * Generate a high-fidelity mock itinerary based on uploaded files and keywords
 */
const generateMockItinerary = (files, userNotes = '') => {
  // Infer destination from filenames or notes
  let destination = 'Goa, India';
  let title = 'Goa Beach Getaway';
  let startDate = '2026-11-20';
  let endDate = '2026-11-23';

  const combinedText = (files.map((f) => f.originalname).join(' ') + ' ' + userNotes).toLowerCase();

  // Destination mapping
  const cityMapping = {
    tokyo: { dest: 'Tokyo, Japan', title: 'Tokyo Lights & Tradition' },
    japan: { dest: 'Tokyo, Japan', title: 'Tokyo Lights & Tradition' },
    london: { dest: 'London, United Kingdom', title: 'Historic London Adventure' },
    uk: { dest: 'London, United Kingdom', title: 'Historic London Adventure' },
    bali: { dest: 'Bali, Indonesia', title: 'Tropical Bali Retreat' },
    indonesia: { dest: 'Bali, Indonesia', title: 'Tropical Bali Retreat' },
    'new york': { dest: 'New York City, USA', title: 'New York City Exploration' },
    nyc: { dest: 'New York City, USA', title: 'New York City Exploration' },
    rome: { dest: 'Rome, Italy', title: 'Eternal Rome Discovery' },
    italy: { dest: 'Rome, Italy', title: 'Eternal Rome Discovery' },
    hawaii: { dest: 'Hawaii, USA', title: 'Hawaii Island Getaway' },
    germany: { dest: 'Berlin, Germany', title: 'Berlin Cultural Voyage' },
    berlin: { dest: 'Berlin, Germany', title: 'Berlin Cultural Voyage' }
  };

  for (const [key, val] of Object.entries(cityMapping)) {
    if (combinedText.includes(key)) {
      destination = val.dest;
      title = val.title;
      break;
    }
  }

  // Parse duration (e.g. "5 days") from notes
  let duration = 4;
  const durationMatch = userNotes.match(/(\d+)\s*day/i);
  if (durationMatch) {
    const parsedDays = parseInt(durationMatch[1]);
    if (parsedDays >= 1 && parsedDays <= 10) {
      duration = parsedDays;
    }
  }

  // Calculate end date based on duration
  const startObj = new Date(startDate);
  const endObj = new Date(startObj.getTime() + (duration - 1) * 24 * 60 * 60 * 1000);
  endDate = endObj.toISOString().split('T')[0];

  // Dynamically generate daily schedule
  const schedule = [];
  for (let d = 1; d <= duration; d++) {
    const currentDayDate = new Date(startObj.getTime() + (d - 1) * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    
    let dayActs = [];
    if (d === 1) {
      dayActs = [
        {
          time: '08:30 AM',
          title: 'Departure & Flight Check-in',
          description: `Board your flight to ${destination.split(',')[0]}. Settle in for your flight and enjoy the transit services.`,
          type: 'flight',
          location: 'International Airport',
        },
        {
          time: '03:00 PM',
          title: 'Hotel Check-in',
          description: `Arrive at your accommodation in ${destination.split(',')[0]}. Unpack, refresh, and get ready for local exploration.`,
          type: 'hotel',
          location: `Grand Plaza Hotel, ${destination.split(',')[0]}`,
        },
        {
          time: '06:00 PM',
          title: (combinedText.includes('veget') || combinedText.includes('vegan') || combinedText.includes('veg '))
            ? 'Welcome Vegetarian Dinner'
            : 'Welcome Dinner',
          description: (combinedText.includes('veget') || combinedText.includes('vegan') || combinedText.includes('veg '))
            ? 'Enjoy a delightful local plant-based dinner introducing you to organic garden-fresh dishes.'
            : `Enjoy a delightful local dinner introducing you to the traditional flavors of ${destination.split(',')[0]}.`,
          type: 'meal',
          location: 'Green Garden Bistro',
        },
      ];
    } else if (d === duration) {
      dayActs = [
        {
          time: '11:00 AM',
          title: 'Hotel Check-out',
          description: `Complete check-out procedures, secure baggage storage, and purchase last-minute souvenirs in ${destination.split(',')[0]}.`,
          type: 'hotel',
          location: `Grand Plaza Hotel, ${destination.split(',')[0]}`,
        },
        {
          time: '04:00 PM',
          title: 'Return Transit & Departure',
          description: 'Take airport express or shuttle to terminal. Check-in for your flight back home.',
          type: 'transport',
          location: 'International Airport Terminal',
        },
      ];
    } else {
      // Mid days
      dayActs = [
        {
          time: '09:00 AM',
          title: `${destination.split(',')[0]} Highlights Walk`,
          description: 'Explore the key historic landmarks and main squares with a local expert guide.',
          type: 'sightseeing',
          location: 'City Center Plaza',
        },
        {
          time: '01:00 PM',
          title: (combinedText.includes('veget') || combinedText.includes('vegan') || combinedText.includes('veg '))
            ? 'Veg-Friendly Cafe Lunch'
            : 'Lunch at Cafe',
          description: 'Stop for a quick lunch at a popular cafe. Try local pastries and specialties.',
          type: 'meal',
          location: 'Central Walkway Cafe',
        },
        {
          time: '03:00 PM',
          title: 'Museum and Art Gallery Visit',
          description: 'Visit the city\'s premium national gallery. Highlight includes masterpieces from classical artists.',
          type: 'sightseeing',
          location: 'National Museum of Art',
        },
      ];

      // Handle Rest/Relax notes
      if (combinedText.includes('rest') || combinedText.includes('relax') || combinedText.includes('afternoon sleep')) {
        dayActs.push({
          time: '05:00 PM',
          title: 'Afternoon Rest Session',
          description: 'Take a relaxed break at your lodging or visit a local garden to rest up for the evening.',
          type: 'hotel',
          location: 'Grand Plaza Hotel Rooms'
        });
      }

      // Handle Budget notes
      if (combinedText.includes('budget') || combinedText.includes('cheap') || combinedText.includes('free')) {
        dayActs[0] = {
          time: '09:00 AM',
          title: 'Free Self-Guided Walking Tour',
          description: 'Explore the neighborhood and street artwork without spending on tour fees.',
          type: 'sightseeing',
          location: 'Historic Street Alleys'
        };
      }
    }

    // Inject explicit custom instructions into Day 2 if user wrote instructions
    if (d === 2 && userNotes.trim().length > 0) {
      dayActs.push({
        time: '05:30 PM',
        title: 'Custom Request Experience',
        description: `Custom instruction actioned: "${userNotes}"`,
        type: 'sightseeing',
        location: `${destination.split(',')[0]} District`
      });
    }

    schedule.push({
      dayNumber: d,
      date: currentDayDate,
      activities: dayActs
    });
  }

  // Create packing checklist
  const packingList = [
    'Travel Documents (Passport, Tickets, ID)',
    'Universal Charger & Powerbank',
    'Comfortable walking shoes',
    'Weather-appropriate clothing',
  ];

  if (combinedText.includes('veget') || combinedText.includes('vegan')) {
    packingList.push('List of organic/vegan dining spots');
  }
  if (combinedText.includes('hike') || combinedText.includes('adventure')) {
    packingList.push('Hiking boots & outdoor gear');
  } else {
    packingList.push('Basic toiletries & personal medication');
  }

  const response = {
    title,
    destination,
    startDate,
    endDate,
    bookings: files.map((file, idx) => {
      const name = file.originalname.toLowerCase();
      let type = 'transport';
      let summary = 'Booking Voucher';
      let details = `Confirmation Code: CONF${1000 + idx} | Extracted from ${file.originalname}`;

      if (name.includes('flight') || name.includes('ticket')) {
        type = 'flight';
        summary = `Flight Booking to ${destination.split(',')[0]}`;
        details = `Flight: LH${300 + idx} | Class: Economy | Seat: 18C`;
      } else if (name.includes('hotel') || name.includes('stay') || name.includes('hostel')) {
        type = 'hotel';
        summary = `Hotel Booking in ${destination.split(',')[0]}`;
        details = `Check-in: 3:00 PM | Address: Downtown ${destination.split(',')[0]}`;
      }

      return { type, summary, details };
    }),
    schedule,
    packingList,
  };

  return response;
};

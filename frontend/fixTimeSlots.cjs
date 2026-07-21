const fs = require("fs");

// We need to generate hours from 6 AM to 10 PM.
// That is 6, 7, 8, 9, 10, 11, 12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10.
// Let's create the array string.
let hoursArrayStr = "[\n";
for (let i = 6; i <= 22; i++) {
  let label = "";
  if (i === 12) {
    label = "12:00 PM";
  } else if (i > 12) {
    label = `${i - 12}:00 PM`;
  } else {
    label = `${i}:00 AM`;
  }
  let id = `h${i}`;
  hoursArrayStr += `  { id: '${id}', label: '${label}' },\n`;
}
hoursArrayStr += "]";

// Update Rooms.tsx
let roomsContent = fs.readFileSync("src/app/pages/Rooms.tsx", "utf8");

const roomsOldSlotsRegex = /const SLOTS = \[[\s\S]*?\];/;
roomsContent = roomsContent.replace(
  roomsOldSlotsRegex,
  `const SLOTS = ${hoursArrayStr};`,
);

// Change Monday to Saturday according to instructions
const roomsOldDaysRegex = /const DAYS = \[.*\];/;
roomsContent = roomsContent.replace(
  roomsOldDaysRegex,
  `const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];`,
);

// Adjust the grid columns to match 6 days + 1 label col = grid-cols-7
roomsContent = roomsContent.replace("grid-cols-6 gap-2", "grid-cols-7 gap-1");

// Make the height of slots smaller since there are many hours
roomsContent = roomsContent.replace("h-16 rounded-md", "h-10 rounded-sm");
roomsContent = roomsContent.replace("<Check size={20}", "<Check size={16}");

fs.writeFileSync("src/app/pages/Rooms.tsx", roomsContent);

// Update Faculty.tsx
let facultyContent = fs.readFileSync("src/app/pages/Faculty.tsx", "utf8");

const facultyOldSlotsRegex = /const SLOTS = \[[\s\S]*?\];/;
facultyContent = facultyContent.replace(
  facultyOldSlotsRegex,
  `const SLOTS = ${hoursArrayStr};`,
);

const facultyOldDaysRegex = /const DAYS = \[.*\];/;
facultyContent = facultyContent.replace(
  facultyOldDaysRegex,
  `const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];`,
);

// Also update the grid columns in faculty
facultyContent = facultyContent.replace(
  "grid-cols-6 gap-2",
  "grid-cols-7 gap-1",
);
facultyContent = facultyContent.replace("h-16 rounded-md", "h-10 rounded-sm");
facultyContent = facultyContent.replace("<Check size={20}", "<Check size={16}");

fs.writeFileSync("src/app/pages/Faculty.tsx", facultyContent);

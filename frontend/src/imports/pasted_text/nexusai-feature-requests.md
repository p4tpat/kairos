I just want to request a few changes:

Change the name of the site to NexusAI

Whenever you click run stage for CP algo, instead of the button changing to completed, create a button called ‘view schedule’ and redirect the user to a preview of a sample schedule in a new tab in this format:

1 table consists of:

Top most center row is the section
2nd row: (by column)

# (subject number– will automatically be numbered when subject is created for a section–must be updated if admin adds or deletes a subject in the section),

subject code (will be inputted by admin when adding a subject),
subject (full name of course–will be inputted by admin when adding a subject),
lec (3 if not lab room. Otherwise, 2. if the lab subject– will be picked by the admin when adding a subject. ask : lab subject click check button if yes then automatically assign value (2 or 3 only))
lab (0 if the subject does not require lab. Otherwise, 1. if the subject is a lab subject. if the lab subject– will be picked by the admin when adding a subject. ask : lab subject click check button if yes then automatically assign value (0 or 1 only))
units (will be inputted by admin in create course),
day of the week,
timeslot (7:30-11:00 AM, 11:00 AM-2:30 PM, or 2:00 - 6:00PM only),
Room

(rows will be dependent on the number of subjects per section)

—--

The tables will be decided on how many sections are there. Please enter a sample schedule using the given variables in the website.

When the user then decides to click the next stage which is GA algo, it will then generate a new schedule in another tab you can view it by also clicking the ‘view schedule button that replaces the run stage button. Generate the schedule in the same format as the table I said for the cp algo. Do the same also for the SA algo as well.

But when the user presses reset pipeline. The table schedule will disappear and will go back to how it was. Only the stage 1 run stage can be interacted with.

Below the dashboard, retain the 2 buttons (reset pipeline, publish final schedule) however change the publish final schedule to download schedule depending on what stage the user selects. Ask the user: which schedule would they like to download and the buttons it will appear will be depending if the user made the ai generate for stage 1 only or stage 1 and 2, or 3 buttons if user generated all 3 versions.

—---
In the section and classes portion,

Add a rename class option when you press the specific class. Also add a delete class button that will notify the user if they are sure to delete the section and warn that they will also be deleting the subjects under the section (for double checking).

Same goes for the subjects, add a delete (add warning) and rename subject.

when you add subject include:

# (subject number– will automatically be numbered when subject is created for a section–must be updated if admin adds or deletes a subject in the section–this does not need inputting),

subject code (will be inputted by admin when adding a subject),
subject (full name of course–will be inputted by admin when adding a subject),
lec (3 if not lab room. Otherwise, 2. if the lab subject– will be picked by the admin when adding a subject. ask : lab subject click check button if yes then automatically assign value (2 or 3 only))
lab (0 if the subject does not require lab. Otherwise, 1. if the subject is a lab subject. if the lab subject– will be picked by the admin when adding a subject. ask : lab subject click check button if yes then automatically assign value (0 or 1 only))
units (will be inputted by admin in create course),

Also add an option to edit the year level of the class if in case the admin makes a mistake in inputting. Do that for other info such as (for subjects): subject code, subject, lec and lab, units

However, for cleanliness, when subjects are displayed below the section, only display subject code and name underneath it. But when you press the subject, it will show all details: subject code, subject, lec and lab, units
For the faculty section, make an option to edit the professor’s name, and also delete a professor (add a warning for double checking) also add an option when adding a faculty if they are: general education or specialized education, and make them display it beside the full time and part time tag below the professor.

For the rooms section, please add a delete option for a created room (add warning for double checking) and an edit room name. Also add a room type dropdown: classroom or laboratory.

For preferences:

In work day preferences, make it similar to the gap minimization section, where users must first click the check button to show the priority scale. Then please add the scale of 1 to 10 below the scale so users can see their position in the scale. Also add an updating label at the bottom of the scale wherein it says low priority (color green from 1 to 4) medium priority (color yellow from 5 to 7) high priority (color red from 8 to 10) if you can also change the color gradient of the sliding line, that would be more helpful too (green gradient to red while sliding from left to right).

Add the scale design in all preferences that needs a scale (which is all)

// Career timeline for the 3D career area.
// Keys are the baked texture names of the stones in areas.glb (their label PNGs live in static/career/,
// regenerate them with `npm run career-labels`). The stones are listed in the order they sit on the rails.
// Dates are decimal years (2021.5 = June 2021). Omit `end` for the current job.
// Stones not listed here are hidden.
//
// The rails in the model have fixed lengths, so the year counter is stretched to fit: while the car is on a
// job's rail, the counter goes from the job's start to its end date.

export const presentYear = 2026.95 // Where the counter ends for the current job

export default {
    careerHetic:           { company: 'Zealit Solutions',  role: 'React Developer Intern',       start: 2021.0,  end: 2021.5  },
    careerUzik:            { company: 'Stackera',          role: 'Associate Software Developer', start: 2021.5,  end: 2022.58 },
    careerImmersiveGarden: { company: 'Recruiterflow',     role: 'Frontend Developer',           start: 2022.58, end: 2025.5  },
    careerOnlineTeacher:   { company: 'Reveal HealthTech', role: 'Software Engineer',            start: 2025.58 },
}

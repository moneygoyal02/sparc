/**
 * Everything the site says, in one place.
 * Change dates, people, fees or the programme here; the layout follows.
 */

const image = (file) => `/assets/images/${file}`

/**
 * A portrait and how to frame it: `x` and `y` say where the face is in the
 * photo (in percent), `zoom` enlarges a face that is small in its photo.
 */
const photo = (file, x = 50, y = 20, zoom = 1) => ({
    src: image(file),
    focus: `${x}% ${y}%`,
    zoom
})

export const workshop = {
    name: 'SPARC Workshop',
    kicker: 'SPARC Sponsored 2-Day Workshop',
    // The title is set in two parts so the second can be emphasised.
    titleStart: 'Advanced Battery Technologies for',
    titleEnd: 'Next-Generation Energy Storage',
    subtitle: 'Modelling, Design, and Thermal Management',
    dates: 'December 18–19, 2026',
    datesShort: 'Dec 18–19, 2026',
    registrationUrl:
        'https://v1.nitj.ac.in/events_registration/workshop_abtnges2026/login'
}

export const facts = [
    { label: 'When', value: 'December 18–19, 2026' },
    { label: 'Where', value: 'NIT Jalandhar, Punjab' },
    { label: 'Participants', value: '60 Seats (In-Person)' },
    { label: 'Deadline', value: 'December 12, 2026', highlight: true }
]

// ── Institutions ────────────────────────────────────────────────────────────

export const supporters = [
    {
        name: 'Ministry of Education, Government of India',
        logo: image('sparc_coordinator_logo.svg'),
        ratio: 2.16
    },
    {
        name: 'SPARC — Scheme for Promotion of Academic and Research Collaboration',
        logo: image('sparc_logo.png'),
        ratio: 2.68
    }
]

export const host = {
    logo: image('header_logos.png'),
    logoAlt: 'NIT Jalandhar Logo',
    department: 'Department of Mechanical Engineering',
    institute: 'Dr B R Ambedkar National Institute of Technology Jalandhar',
    address: 'Punjab, India - 144008',
    website: 'https://www.nitj.ac.in'
}

export const collaborators = [
    {
        name: 'Arizona State University',
        logo: image('asu_logo.png'),
        ratio: 5.56
    },
    {
        name: 'Temple University',
        logo: image('temple_logo.png'),
        ratio: 4.5
    }
]

// ── About ───────────────────────────────────────────────────────────────────

export const about = {
    paragraphs: [
        'The workshop on “Advanced Battery Technologies for Next-Generation Energy Storage: Modelling, Design, and Thermal Management” is an academic dissemination initiative supported by the Scheme for Promotion of Academic and Research Collaboration (SPARC), Ministry of Education, Government of India.',
        'It is organized as part of the collaborative bilateral SPARC project entitled “Thermo-Mechanical Analysis and Experimental Validation of Lithium-Ion Battery Modules for Enhanced Safety and Performance” between Dr B. R. Ambedkar National Institute of Technology (NIT) Jalandhar, Arizona State University (ASU), and Temple University.',
        'The workshop provides an intensive forum covering the thermo-mechanical reliability and performance optimization of lithium-ion batteries (LIBs). It bridges fundamental multi-physics theory with practical engineering design, bringing together researchers, doctoral scholars, and industry professionals to explore cutting-edge simulation, packaging architectures, and experimental methodologies.'
    ],
    campusPhoto: { src: image('building.jpg'), alt: 'NIT Jalandhar Campus' },
    institutions: [
        {
            title: 'About NIT Jalandhar',
            text: 'Dr B R Ambedkar National Institute of Technology, Jalandhar, was established in 1987 as Regional Engineering College and was conferred the status of National Institute of Technology (Deemed University) by the Government of India on October 17, 2002, under the Ministry of Human Resource Development. Declared an “Institute of National Importance” under an Act of Parliament in 2007, NIT Jalandhar offers B.Tech, M.Tech, M.Sc., MBA, and PhD programmes in several disciplines of Engineering, Technology, and Sciences.'
        },
        {
            title: 'About the Department of Mechanical Engineering',
            text: 'The Department of Mechanical Engineering offers B.Tech, M.Tech, and PhD programmes, with the B.Tech programme accredited by the NBA. The Department has experienced faculty and excellent facilities for CAD, simulation, advanced thermal systems, and material testing (DMA, UTM). Active research areas include mechatronics, robotics, system dynamics & control, CFD, thermal polygeneration, biomechanics, alternate fuels, renewable energy, heat transfer, composites, and tribology.'
        },
        {
            title: 'About SPARC',
            text: 'The Scheme for Promotion of Academic and Research Collaboration (SPARC) is a flagship initiative launched by the Ministry of Education (MoE), Government of India, with IIT Kharagpur functioning as the National Coordinating Institute. SPARC fosters high-impact bilateral research and academic partnerships by connecting top-tier Indian institutions with premier global universities ranked among the world’s top 500.'
        }
    ]
}

// ── Workshop contents ───────────────────────────────────────────────────────

/**
 * Each topic is illustrated by a view of the 3D cell pack: `view` names one
 * from src/three/views.js and `picture` says what it shows.
 */
export const topics = [
    {
        title: 'Fundamentals & Heat Generation',
        text: 'Cell architectures, Joule/reaction heat generation, and thermal runaway kinetics.',
        view: 'runaway',
        picture: 'One cell overheats and the failure runs through the pack.'
    },
    {
        title: 'Multi-Physics Modelling',
        text: 'Coupled electrochemical-thermal simulations, 3D CFD thermal mapping, and FEA stress/swelling analysis.',
        view: 'modelling',
        picture:
            'The pack as a meshed model, with a temperature field moving across it.'
    },
    {
        title: 'Thermal Management Systems',
        text: 'Liquid cold plates, nano-enhanced phase change materials (PCMs), and hybrid cooling systems.',
        view: 'cooling',
        picture:
            'A cold plate under the cells draws the heat out, from the base up.'
    },
    {
        title: 'Packaging & Design Optimization',
        text: 'Cell layout, tab/busbar configuration, mechanical integrity, and multi-objective optimization.',
        view: 'spacing',
        picture:
            'Packed tight, the middle runs warm; spaced apart, the pack stays cool.'
    },
    {
        title: 'Experimental Characterization & Validation',
        text: 'Real-time thermography, embedded strain/pressure sensing, abuse testing, and model calibration.',
        view: 'thermography',
        picture:
            'A scan passes over the pack and maps the temperature of each cell.'
    },
    {
        title: 'Smart Monitoring & Emerging Trends',
        text: 'BMS fault detection algorithms, AI-driven health monitoring, and next-generation battery materials.',
        view: 'monitoring',
        picture:
            'Each cell is checked in turn, and the one with a fault is flagged.'
    }
]

export const audience =
    'Faculty members and researchers in Mechanical, Chemical, Thermal, Energy, and related fields, post-doctorates, Ph.D. scholars, postgraduate students, and industry professionals.'

// ── Thermal lab ─────────────────────────────────────────────────────────────

/**
 * The words around the live thermal model. The model itself, and every number
 * in it, is in src/lab/model.js.
 */
export const lab = {
    lead: 'A live thermal model of the 19-cell pack, solved in your browser: one temperature for every cell. Set the load, the cooling and the spacing, then start a fault in a cell and see what the pack does with it.',
    notes: {
        title: 'How the model works',
        how: 'Every cell is one temperature. A cell makes heat as current passes through it, trades heat with the cells beside it across the gap, by conduction through the air and by radiation, and loses heat to the air or to a cold plate. A cell that gets far too hot begins to heat itself: slowly near 90 °C, and beyond stopping near 200 °C.',
        leftOut:
            'Left out are the temperature differences inside a cell, the gas and flame a failing cell throws out, and the electrical circuit. Flame and hot gas often carry a failure from one cell to the next, so a real pack is less forgiving than this one. It is a model to learn from, not to design with.'
    }
}

// ── Speakers ────────────────────────────────────────────────────────────────

export const speakersLead =
    'World-renowned experts in lithium-ion battery safety, thermo-mechanical modelling, electrochemical systems, and next-generation energy storage technologies.'

export const internationalExperts = [
    {
        name: 'Dr. Elham Sahraei',
        type: 'International Expert',
        designation:
            'Associate Professor of Mechanical Engineering & Director, Center for Battery Safety (CBS) / Electric Vehicle Safety Lab (EVSL)',
        affiliation: 'Temple University, USA',
        photo: photo('speaker_elham.jpg', 50, 15),
        bio: 'An internationally recognized expert on lithium-ion battery crashworthiness, mechanical integrity, and abuse mechanics. Pioneer of the Sahraei Failure Criterion — widely adopted by automotive OEMs. Recipient of the 2024 ASME Edward F. Obert Award. Research secured over $3 million in grants from the Office of Naval Research, automotive industry, and federal transportation agencies.'
    },
    {
        name: 'Prof. Arunachala Mada Kannan',
        type: 'International Expert',
        designation:
            'Professor & Graduate Program Chair (Clean Energy Systems), Ira A. Fulton Schools of Engineering',
        affiliation: 'Arizona State University (ASU), USA',
        photo: photo('speaker_kannan.jpg', 62, 8, 1.3),
        bio: 'Over three decades of distinguished leadership in energy conversion and storage technologies. Ph.D. from the Indian Institute of Science (IISc), Bangalore. Author of 150+ high-impact peer-reviewed publications with 8 U.S. patents. Managed sponsored research funding exceeding $9 million from DOE, DOD, and Salt River Project. Associate Editor of the International Journal of Hydrogen Energy.'
    }
]

export const nationalExperts = [
    {
        name: 'Prof. T. J. Dhilip Kumar',
        type: 'Academic Speaker',
        designation: 'Professor',
        affiliation: 'Indian Institute of Technology Ropar',
        photo: photo('speaker_dhilip.jpg', 48, 40, 1.15)
    },
    {
        name: 'Dr. Rabinder Singh Bharj',
        type: 'Academic Speaker',
        designation:
            'Associate Professor, Department of Mechanical Engineering',
        affiliation: 'National Institute of Technology Jalandhar',
        photo: photo('speaker_bharj.jpg', 50, 50)
    },
    {
        name: 'Dr. Saurabh Saxena',
        type: 'Academic Speaker',
        designation: 'Assistant Professor',
        affiliation: 'Indian Institute of Technology Delhi',
        photo: photo('speaker_saxena_small.jpg', 50, 22, 1.2)
    },
    {
        name: 'Dr. Manish Kumar Rathod',
        type: 'Academic Speaker',
        designation: 'Associate Professor',
        affiliation: 'National Institute of Technology, Surat',
        photo: photo('speaker_rathod.jpg', 50, 45, 1.14)
    },
    {
        name: 'Mr. Suraj S D',
        type: 'Industry Speaker',
        designation: 'Founder & CEO',
        affiliation: 'Decibels Lab Pvt Ltd, India',
        photo: photo('speaker_suraj.jpg', 50, 10, 1.25)
    },
    {
        name: 'Mr. Rahul Goyal',
        type: 'Industry Speaker',
        designation: 'Founder & CEO',
        affiliation: 'Republic Motors, Jalandhar, India',
        photo: photo('speaker_rahul.jpg', 50, 5, 1.2)
    },
    {
        name: 'Dr. Rajan Kumar',
        type: 'Workshop Coordinator',
        designation:
            'Assistant Professor, Department of Mechanical Engineering',
        affiliation: 'NIT Jalandhar, Punjab',
        photo: photo('organizer_2.png', 50, 12, 1.1)
    },
    {
        name: 'Prof. T. Srinivas',
        type: 'Workshop Co-Coordinator',
        designation: 'Professor, Department of Mechanical Engineering',
        affiliation: 'NIT Jalandhar, Punjab',
        photo: photo('organizer_1.jpg', 50, 15)
    }
]

// ── Patrons, organizers and committee ───────────────────────────────────────

export const patrons = [
    {
        name: 'Prof. Binod Kumar Kanaujia',
        role: 'Patron',
        lines: [
            'Director',
            'Dr B R Ambedkar National Institute of Technology Jalandhar'
        ],
        photo: photo('patron_1.jpg', 49, 10, 1.8)
    },
    {
        name: 'Prof. Rohit Mehra',
        role: 'Co-Patron',
        lines: [
            'Dean (Research and Consultancy)',
            'Dr B R Ambedkar National Institute of Technology Jalandhar'
        ],
        photo: photo('patron_3.jpg', 55, 14)
    }
]

export const organizers = [
    {
        name: 'Dr. Rajan Kumar',
        role: 'Coordinator',
        lines: [
            'Assistant Professor',
            'Department of Mechanical Engineering',
            'NIT Jalandhar, Punjab'
        ],
        photo: photo('organizer_2.png', 50, 12, 1.1)
    },
    {
        name: 'Dr. Tangellapalli Srinivas',
        role: 'Co-Coordinator',
        lines: [
            'Professor',
            'Department of Mechanical Engineering',
            'NIT Jalandhar, Punjab'
        ],
        photo: photo('organizer_1.jpg', 50, 15)
    }
]

export const committee = [
    'Prof. Joseph Anand Vaz',
    'Prof. Subhash Chander',
    'Prof. Raman Bedi',
    'Prof. Pramod Kumar',
    'Prof. Dinesh Kumar Shukla',
    'Er. Ajay Trehan',
    'Dr. R. S. Bharj',
    'Dr. Rajeev Kukreja',
    'Dr. S. K. Tiwari',
    'Dr. Sarbjot Singh Sandhu',
    'Dr. Dushyant Singh',
    'Dr. Ashok Kumar Bagha',
    'Dr. Dwesh K. Singh',
    'Dr. Manoj Kumar',
    'Dr. Nitin Sharma',
    'Dr. Ranchan Chauhan',
    'Dr. Sanjay',
    'Dr. Satyender Singh',
    'Dr. Saurabh Kango',
    'Dr. Sumit Sharma',
    'Dr. Harpreet Singh',
    'Dr. Parnika Shrivastava',
    'Dr. Ravi Kant Ravi'
]

// ── Programme ───────────────────────────────────────────────────────────────

// Shown only if programmeDays is empty.
export const programmeNotice =
    'Programme schedule will be announced soon. Stay tuned for updates.'

export const programmeTimeZone = 'All times in IST (UTC+05:30).'

// Both speakers give a talk on each day.
const suraj = {
    speaker: 'Mr. Suraj S D',
    affiliation:
        'Founder & CEO, Decibels Lab Pvt Ltd, Bengaluru, Karnataka, India'
}

const sahraei = {
    speaker: 'Dr. Elham Sahraei',
    affiliation:
        'Associate Professor, Department of Mechanical Engineering, Temple University, USA'
}

export const programmeDays = [
    {
        id: 'day-1',
        title: 'Day 1',
        date: 'Friday, December 18, 2026',
        sessions: [
            { time: '10:00 am – 10:40 am', title: 'Inaugural Session' },
            {
                time: '10:40 am – 11:00 am',
                title: 'High Tea Break',
                isBreak: true
            },
            {
                time: '11:00 am – 11:50 am',
                label: 'Session 1',
                title: "Heavy Lead to Lithium Light: A Mechanical Engineer's Perspective on Battery System Architecture",
                speaker: 'Dr. Rabinder Singh Bharj',
                affiliation:
                    'Associate Professor, Department of Mechanical Engineering, National Institute of Technology Jalandhar, India'
            },
            {
                time: '12:00 pm – 01:00 pm',
                label: 'Session 2',
                title: 'Insights of 2D Carbon Lattices and Heterostructures as Alkali-ion Batteries Materials',
                speaker: 'Prof. T. J. Dhilip Kumar',
                affiliation:
                    'Professor, Department of Chemistry, Indian Institute of Technology Ropar, India'
            },
            {
                time: '01:00 pm – 02:00 pm',
                title: 'Lunch Break at The Snackers',
                isBreak: true
            },
            {
                time: '02:00 pm – 03:00 pm',
                label: 'Session 3',
                title: 'Modeling Approaches for Battery Cells and Battery Packs',
                ...suraj
            },
            {
                time: '03:00 pm – 04:00 pm',
                label: 'Session 4',
                title: 'Electrochemical and Multi-physics Modeling of Lithium-ion Batteries',
                ...sahraei
            },
            { time: '04:00 pm – 04:15 pm', title: 'Tea Break', isBreak: true },
            {
                time: '04:15 pm – 05:30 pm',
                label: 'Session 5',
                title: 'Hands-on Training Session on Battery Thermal Management System',
                speaker: 'Dr. T. Srinivas and Dr. Rajan Kumar',
                affiliation: 'NIT Jalandhar, Punjab'
            },
            {
                time: '07:30 pm – 08:30 pm',
                title: 'Dinner at The Snackers',
                isBreak: true
            }
        ]
    },
    {
        id: 'day-2',
        title: 'Day 2',
        date: 'Saturday, December 19, 2026',
        // The printed schedule repeats 8 and 9 and says 1 am for lunch.
        // Follow the time order here: sessions 6–10 and lunch at 1 pm.
        sessions: [
            {
                time: '10:00 am – 10:50 am',
                label: 'Session 6',
                title: 'Safety Modeling of Lithium-ion Batteries under Mechanical Loading',
                ...sahraei
            },
            { time: '10:50 am – 11:10 am', title: 'Tea Break', isBreak: true },
            {
                time: '11:10 am – 12:00 pm',
                label: 'Session 7',
                title: 'BMS Fault Detection Algorithms',
                ...suraj
            },
            {
                time: '12:00 pm – 12:50 pm',
                label: 'Session 8',
                title: 'Industry/Application Perspective on Batteries/EVs',
                speaker: 'Mr. Rahul Goyal',
                affiliation: 'Founder & CEO, Republic Motors, Jalandhar, India'
            },
            {
                time: '01:00 pm – 02:00 pm',
                title: 'Lunch Break at The Snackers',
                isBreak: true
            },
            {
                time: '02:00 pm – 02:50 pm',
                label: 'Session 9',
                title: 'Temperature Regulation in Batteries Employing Phase Change Materials Through Innovative Configurations',
                speaker: 'Dr. Manish Kumar Rathod',
                affiliation:
                    'Associate Professor, Department of Mechanical Engineering, National Institute of Technology Surat, India'
            },
            {
                time: '02:50 pm – 03:40 pm',
                label: 'Session 10',
                title: 'Machine Learning Framework for Early Life Prognostics of Battery Health and Degradation Modes',
                speaker: 'Dr. Saurabh Saxena',
                affiliation:
                    'Centre for Automotive Research and Tribology, Indian Institute of Technology Delhi, India'
            },
            { time: '03:40 pm – 04:15 pm', title: 'Valedictory Session' },
            {
                time: '04:15 pm – 04:45 pm',
                title: 'Valedictory Tea',
                isBreak: true
            }
        ]
    }
]

// ── Registration ────────────────────────────────────────────────────────────

export const registration = {
    capacity: {
        before: 'The maximum number of allowed participants shall be ',
        strong: '60 (in-person only)',
        after: '. There is no online participation mode.'
    },
    deadline: 'December 12, 2026',
    feeGroups: [
        {
            title: 'Internal (NIT Jalandhar)',
            fees: [
                ['UG / PG', 'Nil'],
                ['Ph.D. Scholars', '₹ 200'],
                ['Faculty Members', '₹ 500']
            ]
        },
        {
            title: 'External (Other Organisations)',
            fees: [
                ['UG / PG / Ph.D.', '₹ 236'],
                ['Faculty / Industry Personnel', '₹ 590']
            ]
        }
    ],
    accommodation:
        'On-campus accommodation will be provided on a payment basis, subject to prior request in the registration form and availability.'
}

// ── Contact ─────────────────────────────────────────────────────────────────

export const investigators = [
    {
        heading: 'Principal Investigator',
        name: 'Dr. Rajan Kumar',
        position: 'Assistant Professor (Coordinator)',
        email: 'rajank@nitj.ac.in',
        phone: '+91-8894990325'
    },
    {
        heading: 'Co-Principal Investigator',
        name: 'Dr. Tangellapalli Srinivas',
        position: 'Professor (Co-Coordinator)',
        email: 'srinivast@nitj.ac.in',
        phone: '+91-8056300923'
    }
]

/**
 * Who built the site, and where to find them. A link is read out as
 * "Money Goyal on LinkedIn"; `spoken` says what to read out instead.
 */
export const credit = {
    name: 'Money Goyal',
    detail: 'B.Tech Final-Year, Mechanical Engineering, NIT Jalandhar',
    links: [
        {
            label: 'moneygoyal.in',
            url: 'https://www.moneygoyal.in/',
            spoken: 'Money Goyal’s website, moneygoyal.in'
        },
        { label: 'LinkedIn', url: 'https://www.linkedin.com/in/moneygoyal/' },
        { label: 'Instagram', url: 'https://www.instagram.com/_moneygoyal/' },
        { label: 'GitHub', url: 'https://github.com/moneygoyal02' }
    ]
}

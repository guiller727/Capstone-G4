import type pg from 'pg';

/** Date offset from today as YYYY-MM-DD. */
function d(offsetDays: number): string {
  const t = new Date();
  t.setUTCHours(12, 0, 0, 0);
  t.setUTCDate(t.getUTCDate() + offsetDays);
  return t.toISOString().slice(0, 10);
}

const CHAPTERS: { number: string; title: string; parts: string[] }[] = [
  {
    number: '1',
    title: 'The Problem and Its Background',
    parts: [
      'Background of the Study',
      'Statement of the Problem',
      'Objectives of the Study',
      'Scope and Delimitations',
      'Significance of the Study',
      'Definition of Terms',
    ],
  },
  {
    number: '2',
    title: 'Review of Related Literature and Studies',
    parts: [
      'Automated Optical Inspection (AOI) vs. Manual PCB Inspection',
      'Low-Cost and Edge-Deployed Computer Vision',
      'YOLO-Based PCB Component Detection',
      'Small-Object Detection and YOLO Robustness',
      'Controlled Illumination and Image Preprocessing',
      'PCB Identification and Adaptability',
      'Synthesis of Related Literature and Studies',
      'Research Gap',
    ],
  },
  {
    number: '3',
    title: 'Methodology',
    parts: [
      'Research Design',
      'System Architecture',
      'Hardware Requirements',
      'Software Requirements',
      'Dataset Preparation',
      'Image Acquisition',
      'AI Model Development and Training',
      'PCB Identification and Side Detection',
      'Golden Reference Comparison',
      'Pass, Fail, Review Classification',
      'System Integration',
      'Testing and Evaluation Procedures',
      'Data Analysis',
    ],
  },
  {
    number: '4',
    title: 'Results and Discussion',
    parts: ['Presentation of Results', 'Analysis and Interpretation of Data', 'Discussion of Findings'],
  },
  {
    number: '5',
    title: 'Summary, Conclusions, and Recommendations',
    parts: ['Summary of Findings', 'Conclusions', 'Recommendations'],
  },
];

const COMPONENTS: [string, string, number | null, number][] = [
  // name, description, planned qty, estimated price (PHP)
  ['Raspberry Pi 5 4GB', 'Main edge-AI compute board, 4GB RAM', 1, 4500],
  ['EMEET C60E 4K Camera', 'Top-side USB camera, 4K', 1, 2000],
  ['Arducam 16MP Camera', 'Bottom-side camera, 16MP autofocus', 1, 1800],
  ['WS2812B LED Strip', 'Addressable LEDs for controlled illumination inside the chamber', 1, 250],
  ['MicroSD Card', '64GB, Class 10 / A2 for Raspberry Pi OS and models', 1, 600],
  ['Power Supply', 'Official 27W USB-C supply for Raspberry Pi 5; 5V supply for LEDs', 1, 750],
  ['Cooling System', 'Raspberry Pi 5 Active Cooler', 1, 350],
  ['LCD Display', 'Touch display for the operator interface', 1, 2500],
  ['Jumper Wires', 'Male–female and male–male jumper wire set', 1, 120],
  ['Other electronic components', 'Resistors, capacitors, level shifter, connectors, mounting hardware', null, 500],
];

export async function seedDatabase(client: pg.PoolClient, includeSample: boolean): Promise<void> {
  // Paper chapters
  for (let i = 0; i < CHAPTERS.length; i++) {
    const c = CHAPTERS[i];
    const { rows } = await client.query(
      'INSERT INTO chapters (number, title, sort_order) VALUES ($1,$2,$3) RETURNING id',
      [c.number, c.title, i + 1],
    );
    for (let j = 0; j < c.parts.length; j++) {
      // In the sample workspace, the first two parts of Chapter 1 are done
      const done = includeSample && i === 0 && j < 2;
      await client.query(
        'INSERT INTO chapter_sections (chapter_id, title, completed, sort_order) VALUES ($1,$2,$3,$4)',
        [rows[0].id, c.parts[j], done, j + 1],
      );
    }
  }

  // Components
  const componentIds: number[] = [];
  for (let i = 0; i < COMPONENTS.length; i++) {
    const [name, description, planned, est] = COMPONENTS[i];
    let purchased = 0;
    let status = 'Not Purchased';
    let actual: number | null = null;
    let supplier: string | null = null;
    let date: string | null = null;
    if (includeSample && i === 0) {
      purchased = 1; status = 'Acquired / Available'; actual = 4500; supplier = 'Online store'; date = d(-12);
    }
    if (includeSample && i === 3) {
      purchased = 1; status = 'Purchased'; actual = 250; supplier = 'Local electronics shop'; date = d(-6);
    }
    const acquired = status === 'Purchased' || status === 'Acquired / Available';
    const { rows } = await client.query(
      `INSERT INTO components (name, description, planned_qty, purchased_qty, available_qty, status,
        estimated_price, actual_price, supplier, purchase_date, acquired, sort_order)
       VALUES ($1,$2,$3,$4,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
      [name, description, planned, purchased, status, est, actual, supplier, date, acquired, i + 1],
    );
    componentIds.push(rows[0].id);
  }

  // Milestones (always useful; dates are rough placeholders to edit)
  const milestones: [string, string, number, boolean][] = [
    ['Research and Proposal Completion', 'Approved title and proposal', -40, true],
    ['Chapter 1 Completion', 'Problem and background finalized', 10, false],
    ['Chapter 2 Completion', 'Related literature and research gap', 24, false],
    ['Chapter 3 Completion', 'Methodology finalized', 38, false],
    ['Hardware Procurement', 'All planned components acquired', 21, false],
    ['Hardware Assembly', 'Chamber, cameras and lighting assembled', 45, false],
    ['Camera Integration', 'Both cameras capturing from the Raspberry Pi 5', 52, false],
    ['Dataset Preparation', 'Images captured and annotated for both board sides', 60, false],
    ['AI Model Training', 'YOLOv8 model trained and validated', 75, false],
    ['PCB Detection Implementation', 'Board identification and side detection working', 85, false],
    ['Golden Reference Implementation', 'Comparison against golden boards', 95, false],
    ['System Integration', 'End-to-end inspection on the Pi', 105, false],
    ['Testing and Evaluation', 'Test cases executed and results recorded', 118, false],
    ['Final Documentation', 'Chapters 4 and 5 complete', 130, false],
    ['Final Defense Preparation', 'Slides, demo and rehearsal', 140, false],
  ];
  for (let i = 0; i < milestones.length; i++) {
    const [title, description, off, done] = milestones[i];
    const completed = includeSample && done;
    await client.query(
      'INSERT INTO milestones (title, description, target_date, completed, completed_date, sort_order) VALUES ($1,$2,$3,$4,$5,$6)',
      [title, description, d(off), completed, completed ? d(off) : null, i + 1],
    );
  }

  // Software development items
  const software: [string, string, string, string][] = [
    ['System Architecture', 'Module layout: capture → preprocess → detect → compare → classify', 'Done', 'High'],
    ['Camera Integration', 'Capture from EMEET C60E (top) and Arducam 16MP (bottom)', 'In Progress', 'High'],
    ['Image Acquisition', 'Triggered capture with fixed exposure under LED lighting', 'Not Started', 'High'],
    ['Image Preprocessing', 'Crop, deskew, white balance, normalization', 'Not Started', 'Medium'],
    ['PCB Identification', 'Recognize which board model is in the chamber', 'Not Started', 'Medium'],
    ['PCB Side Detection', 'Determine front vs. back side', 'Not Started', 'Medium'],
    ['YOLOv8 Model Training', 'Train on annotated dataset; export for edge inference', 'Not Started', 'Urgent'],
    ['Component Detection', 'Run inference on the Raspberry Pi 5', 'Not Started', 'High'],
    ['Golden Reference Comparison', 'Compare detections against golden board layout', 'Not Started', 'High'],
    ['Pass / Fail / Review Classification', 'Tri-tier decision rules and confidence thresholds', 'Not Started', 'High'],
    ['Database / Data Logging', 'Store inspection results and images', 'Not Started', 'Low'],
    ['User Interface', 'Operator screen on the LCD display', 'Not Started', 'Medium'],
    ['Raspberry Pi Deployment', 'Service setup, autostart, performance tuning', 'Not Started', 'Medium'],
    ['System Integration', 'Connect all modules end to end', 'Not Started', 'High'],
    ['Testing and Debugging', 'Unit and integration tests', 'Not Started', 'Medium'],
  ];
  for (let i = 0; i < software.length; i++) {
    const [name, desc, status, prio] = software[i];
    const st = includeSample ? status : 'Not Started';
    await client.query(
      'INSERT INTO software_tasks (name, description, status, priority, completed, sort_order) VALUES ($1,$2,$3,$4,$5,$6)',
      [name, desc, st, prio, st === 'Done', i + 1],
    );
  }

  if (!includeSample) return;

  // Members (rename these to your group members)
  const members: number[] = [];
  for (const name of ['Member A', 'Member B', 'Member C', 'Member D']) {
    const { rows } = await client.query('INSERT INTO members (name) VALUES ($1) RETURNING id', [name]);
    members.push(rows[0].id);
  }

  // Sample expenses
  const expenses: [number, number | null, string, number, number, number, boolean][] = [
    [0, componentIds[0], 'Raspberry Pi 5 4GB', 1, 4500, -12, true],
    [1, componentIds[1], 'EMEET C60E 4K Camera', 1, 2000, -3, false],
    [2, componentIds[3], 'WS2812B LED Strip', 2, 250, -6, true],
  ];
  for (const [m, comp, item, qty, price, off, paid] of expenses) {
    await client.query(
      `INSERT INTO expenses (member_id, component_id, item, quantity, unit_price, purchase_date, paid, paid_date)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [members[m], comp, item, qty, price, d(off), paid, paid ? d(off) : null],
    );
  }

  // Sample tasks
  const tasks: [string, string, string, string, number, boolean][] = [
    ['Revise Background of the Study', 'Apply adviser comments from the last consultation', 'Research and Documentation', 'High', -2, false],
    ['Finish Statement of the Problem', 'Align specific questions with objectives', 'Research and Documentation', 'High', 0, false],
    ['Gather 10 more related studies for Chapter 2', 'Focus on small-object detection and edge deployment', 'Research and Documentation', 'Medium', 5, false],
    ['Canvass camera and LCD prices', 'Compare at least two suppliers', 'Hardware Development', 'Medium', 3, false],
    ['Design chamber enclosure layout', 'Camera mounting heights and LED placement', 'Hardware Development', 'High', 9, false],
    ['Set up Raspberry Pi 5 OS and Python environment', 'Install OpenCV and Ultralytics', 'Software Development', 'Urgent', -5, true],
    ['Capture pilot images of sample PCBs', 'Front and back, with and without LED lighting', 'AI Model Development', 'High', 14, false],
    ['Draft test case list for Chapter 3', 'Cover Pass, Fail and Review scenarios', 'PCB Inspection and Testing', 'Medium', 18, false],
    ['Schedule consultation with adviser', 'Bring updated Chapters 1–2', 'Administrative / Other', 'Low', 6, false],
  ];
  for (const [title, desc, cat, prio, off, done] of tasks) {
    await client.query(
      `INSERT INTO tasks (title, description, category, priority, due_date, completed, completed_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [title, desc, cat, prio, d(off), done, done ? new Date().toISOString() : null],
    );
  }

  // Sample reminders
  await client.query(
    `INSERT INTO reminders (title, description, remind_date, remind_time, priority) VALUES
     ($1,$2,$3,'09:00','High'), ($4,$5,$6,'13:00','Medium')`,
    [
      'Group meeting: hardware plan', 'Agree on enclosure dimensions and camera placement', d(1),
      'Submit progress report', 'Send updated chapters to the adviser', d(7),
    ],
  );

  // Sample test cases
  const tests: [string, string, string, string, string, string, string, number | null][] = [
    ['TC-001', 'Detect all components on a known-good board', 'Sample PCB A', 'Front', 'All components detected; classified Pass', '', 'Not Tested', null],
    ['TC-002', 'Detect a missing resistor', 'Sample PCB A', 'Front', 'Missing component flagged; classified Fail', '', 'Not Tested', null],
    ['TC-003', 'Low-confidence detection under poor lighting', 'Sample PCB A', 'Back', 'Classified Review for manual check', '', 'Not Tested', null],
  ];
  for (const [code, desc, type, side, exp, act, status, off] of tests) {
    await client.query(
      `INSERT INTO test_cases (test_code, description, pcb_type, pcb_side, expected_result, actual_result, status, date_tested)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [code, desc, type, side, exp, act || null, status, off === null ? null : d(off)],
    );
  }

  await client.query(
    `INSERT INTO activity_logs (action, resource, message) VALUES ('seed','workspace','The workspace was created with starter data.')`,
  );
}

/** Seed once, on the very first start against an empty database. */
export async function seedIfNeeded(client: pg.PoolClient): Promise<boolean> {
  const { rows } = await client.query(`SELECT value FROM app_meta WHERE key = 'seeded'`);
  if (rows.length) return false;
  const includeSample = process.env.SEED_SAMPLE_DATA !== 'false';
  await seedDatabase(client, includeSample);
  await client.query(`INSERT INTO app_meta (key, value) VALUES ('seeded', now()::text)`);
  return true;
}

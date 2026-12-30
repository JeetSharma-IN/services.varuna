-- Rich customer-facing hospital fields & uploaded image support
ALTER TABLE hospitals ADD COLUMN IF NOT EXISTS address VARCHAR(350);
ALTER TABLE hospitals ADD COLUMN IF NOT EXISTS established_year INTEGER;
ALTER TABLE hospitals ADD COLUMN IF NOT EXISTS bed_count INTEGER;
ALTER TABLE hospitals ADD COLUMN IF NOT EXISTS phone VARCHAR(40);
ALTER TABLE hospitals ADD COLUMN IF NOT EXISTS image_url VARCHAR(500);
ALTER TABLE hospitals ADD COLUMN IF NOT EXISTS specialities_summary VARCHAR(500);

-- Human-readable navigation subtitles (replaces raw .html filenames in dropdowns)
ALTER TABLE navigation_items ADD COLUMN IF NOT EXISTS description VARCHAR(160);

UPDATE navigation_items SET description = 'VRYZONICS collective overview'
 WHERE nav_key = 'home' AND (description IS NULL OR description = '');
UPDATE navigation_items SET description = 'Accredited partner hospitals across India'
 WHERE nav_key = 'hospitals' AND (description IS NULL OR description = '');
UPDATE navigation_items SET description = 'Verified specialists & clinical credentials'
 WHERE nav_key = 'doctors' AND (description IS NULL OR description = '');
UPDATE navigation_items SET description = 'Cardiology, Oncology, Ortho & 25+ departments'
 WHERE nav_key = 'specialities' AND (description IS NULL OR description = '');
UPDATE navigation_items SET description = 'Step-by-step international patient coordination'
 WHERE nav_key = 'patient-journey' AND (description IS NULL OR description = '');
UPDATE navigation_items SET description = 'Sign in to submit & track your care request'
 WHERE nav_key = 'request-assistance' AND (description IS NULL OR description = '');

-- Seed comprehensive medical specialities (admins can also add custom specialities anytime)
INSERT INTO specialties (id, name, slug, description, active, display_order) VALUES
(gen_random_uuid(), 'Cardiology & Cardiac Surgery', 'cardiology-cardiac-surgery', 'Heart bypass (CABG), valve replacement, angioplasty, stents, arrhythmia care, and paediatric cardiology.', true, 1),
(gen_random_uuid(), 'Oncology & Cancer Care', 'oncology-cancer-care', 'Surgical, medical, and radiation oncology (IMRT/IGRT), breast and prostate cancer, and multidisciplinary tumour boards.', true, 2),
(gen_random_uuid(), 'Orthopaedics & Joint Replacement', 'orthopaedics-joint-replacement', 'Total knee and hip replacement, robotic joint surgery, arthroscopy, sports injuries, and trauma care.', true, 3),
(gen_random_uuid(), 'Neurology & Neurosurgery', 'neurology-neurosurgery', 'Brain tumour surgery, stroke intervention, epilepsy management, DBS, and minimally invasive neuro procedures.', true, 4),
(gen_random_uuid(), 'Spine Surgery', 'spine-surgery', 'Spinal fusion, microdiscectomy for slip disc, scoliosis correction, and minimally invasive spine procedures.', true, 5),
(gen_random_uuid(), 'Organ Transplant (Liver & Kidney)', 'organ-transplant-liver-kidney', 'Living-donor liver and kidney transplant programmes with dedicated pre- and post-transplant coordination.', true, 6),
(gen_random_uuid(), 'Gastroenterology & Hepatology', 'gastroenterology-hepatology', 'Digestive disorders, advanced endoscopy, ERCP, liver disease management, and GI surgery.', true, 7),
(gen_random_uuid(), 'Urology & Andrology', 'urology-andrology', 'Laser kidney stone removal (RIRS), robotic prostate surgery, reconstructive urology, and men''s health.', true, 8),
(gen_random_uuid(), 'Nephrology & Dialysis', 'nephrology-dialysis', 'Chronic kidney disease management, haemodialysis, peritoneal dialysis, and renal transplant workups.', true, 9),
(gen_random_uuid(), 'Obstetrics, Gynaecology & Maternity', 'obstetrics-gynaecology-maternity', 'High-risk pregnancy care, minimally invasive gynaecological surgery, fibroids, and women''s health.', true, 10),
(gen_random_uuid(), 'IVF & Fertility Medicine', 'ivf-fertility-medicine', 'IVF, ICSI, fertility preservation, egg/embryo freezing, and reproductive endocrinology.', true, 11),
(gen_random_uuid(), 'Ophthalmology & Eye Care', 'ophthalmology-eye-care', 'Premium IOL cataract surgery, LASIK/SMILE laser vision correction, retina, glaucoma, and corneal transplants.', true, 12),
(gen_random_uuid(), 'Dental & Maxillofacial Surgery', 'dental-maxillofacial-surgery', 'All-on-4 dental implants, full-mouth rehabilitation, smile design, and jaw reconstruction.', true, 13),
(gen_random_uuid(), 'Bariatric & Weight-Loss Surgery', 'bariatric-weight-loss-surgery', 'Laparoscopic gastric sleeve, gastric bypass, and metabolic surgery for diabetes and obesity.', true, 14),
(gen_random_uuid(), 'General & Laparoscopic Surgery', 'general-laparoscopic-surgery', 'Minimally invasive gallbladder, hernia, appendix, thyroid, and abdominal surgical procedures.', true, 15),
(gen_random_uuid(), 'ENT (Ear, Nose & Throat)', 'ent-ear-nose-throat', 'Cochlear implants, endoscopic sinus surgery, micro-ear surgery, voice disorders, and head & neck care.', true, 16),
(gen_random_uuid(), 'Pulmonology & Chest Medicine', 'pulmonology-chest-medicine', 'Interventional pulmonology, bronchoscopy, asthma/COPD management, sleep apnoea, and thoracic surgery.', true, 17),
(gen_random_uuid(), 'Paediatrics & Neonatology', 'paediatrics-neonatology', 'Child health, NICU/PICU critical care, paediatric surgery, and congenital condition management.', true, 18),
(gen_random_uuid(), 'Dermatology & Cosmetology', 'dermatology-cosmetology', 'Clinical dermatology, laser treatments, hair restoration, and skin-rejuvenation procedures.', true, 19),
(gen_random_uuid(), 'Plastic & Reconstructive Surgery', 'plastic-reconstructive-surgery', 'Reconstructive microsurgery, post-trauma and post-oncology reconstruction, and aesthetic surgery.', true, 20),
(gen_random_uuid(), 'Endocrinology & Diabetes', 'endocrinology-diabetes', 'Thyroid, diabetes, pituitary, adrenal, osteoporosis, and metabolic hormone care.', true, 21),
(gen_random_uuid(), 'Haematology & Bone Marrow Transplant', 'haematology-bone-marrow-transplant', 'Leukaemia, lymphoma, thalassaemia, sickle-cell care, and autologous/allogeneic BMT units.', true, 22),
(gen_random_uuid(), 'Rheumatology & Autoimmune Care', 'rheumatology-autoimmune-care', 'Rheumatoid arthritis, lupus, ankylosing spondylitis, and biological infusion therapies.', true, 23),
(gen_random_uuid(), 'Vascular & Endovascular Surgery', 'vascular-endovascular-surgery', 'Varicose veins, aortic aneurysm repair, peripheral artery disease, and diabetic foot limb salvage.', true, 24),
(gen_random_uuid(), 'Psychiatry & Mental Health', 'psychiatry-mental-health', 'Confidential clinical psychiatry, behavioural therapy, stress recovery, and neuro-rehabilitation.', true, 25),
(gen_random_uuid(), 'Emergency & Critical Care (ICU)', 'emergency-critical-care-icu', '24x7 trauma care, multi-organ intensive care, and air/road medical evacuation coordination.', true, 26),
(gen_random_uuid(), 'Internal Medicine & Diagnostics', 'internal-medicine-diagnostics', 'Comprehensive adult diagnostics, complex fever/infection workups, and second-opinion coordination.', true, 27),
(gen_random_uuid(), 'Physiotherapy & Rehabilitation', 'physiotherapy-rehabilitation', 'Post-surgical orthopaedic, cardiac, and neuro rehabilitation programmes during India recovery stays.', true, 28),
(gen_random_uuid(), 'Radiology & Nuclear Medicine', 'radiology-nuclear-medicine', 'PET-CT, 3T MRI, interventional radiology, and precision nuclear-medicine diagnostics.', true, 29),
(gen_random_uuid(), 'Preventive Health Check-ups', 'preventive-health-checkups', 'Executive whole-body screening packages, cardiac risk profiling, and early cancer detection.', true, 30)
ON CONFLICT (slug) DO NOTHING;

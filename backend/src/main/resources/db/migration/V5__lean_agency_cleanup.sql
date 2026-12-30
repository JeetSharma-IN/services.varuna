-- Lean agency cleanup: remove unused customer document vault & clean navigation items
ALTER TABLE app_users DROP COLUMN IF EXISTS profile_photo_document_id;
DROP TABLE IF EXISTS customer_documents CASCADE;

DELETE FROM navigation_items WHERE nav_key IN ('home', 'request-assistance');
UPDATE navigation_items SET label = 'Hospitals', description = 'Verified Indian hospitals with photos & addresses', sort_order = 1 WHERE nav_key = 'hospitals';
UPDATE navigation_items SET label = 'Doctors', description = 'Specialists, qualifications & consultation help', sort_order = 2 WHERE nav_key = 'doctors';
UPDATE navigation_items SET label = 'Specialities', description = 'Cardiology, Oncology, Ortho, Eye, IVF & 25+ more', sort_order = 3 WHERE nav_key = 'specialities';
UPDATE navigation_items SET label = 'Patient Journey', description = 'Step-by-step travel & hospital support', sort_order = 4 WHERE nav_key = 'patient-journey';

CREATE TABLE IF NOT EXISTS students (
 id INT AUTO_INCREMENT PRIMARY KEY,
 name VARCHAR(100) NOT NULL,
 grade VARCHAR(20) NOT NULL,
 email VARCHAR(150) NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS attendance (
 student_id INT NOT NULL,
 attendance_date DATE NOT NULL,
 status ENUM('Present','Absent','Late') NOT NULL,
 PRIMARY KEY (student_id, attendance_date),
 FOREIGN KEY(student_id) REFERENCES students(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS portal_accounts (
 id INT AUTO_INCREMENT PRIMARY KEY,
 username VARCHAR(40) NOT NULL UNIQUE,
 name VARCHAR(100) NOT NULL,
 role ENUM('teacher','student') NOT NULL,
 grade VARCHAR(20),
 student_id INT UNIQUE,
 password_hash VARCHAR(161) NOT NULL,
 FOREIGN KEY(student_id) REFERENCES students(id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS assignments (
 id INT AUTO_INCREMENT PRIMARY KEY,
 title VARCHAR(150) NOT NULL,
 description VARCHAR(2000) NOT NULL,
 grade VARCHAR(20) NOT NULL,
 due_date DATE NOT NULL,
 author_id INT,
 FOREIGN KEY(author_id) REFERENCES portal_accounts(id) ON DELETE SET NULL
);
CREATE TABLE IF NOT EXISTS assignment_completions (
 assignment_id INT NOT NULL,
 student_id INT NOT NULL,
 PRIMARY KEY (assignment_id,student_id),
 FOREIGN KEY(assignment_id) REFERENCES assignments(id) ON DELETE CASCADE,
 FOREIGN KEY(student_id) REFERENCES students(id) ON DELETE CASCADE
);
INSERT IGNORE INTO students (name, grade, email) VALUES
 ('Aarav Demo','Grade 8','aarav@example.test'),
 ('Diya Demo','Grade 9','diya@example.test'),
 ('Neel Demo','Grade 8','neel@example.test'),
 ('Meera Demo','Grade 10','meera@example.test');

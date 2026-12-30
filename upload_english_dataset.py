import json
import firebase_admin
from firebase_admin import credentials, firestore

# Firebase connection
cred = credentials.Certificate("serviceAccountKey.json")
firebase_admin.initialize_app(cred)

db = firestore.client()

# Read English dataset
with open("readwise_english_dataset_v1.json", "r", encoding="utf-8") as file:
    dataset = json.load(file)

# Upload lessons
lessons = dataset["lessons"]

for lesson in lessons:
    lesson_id = lesson["id"]

    db.collection("lessons").document(lesson_id).set(lesson)

    print(f"Uploaded: {lesson_id}")

print(f"\nSuccessfully uploaded {len(lessons)} English lessons!")
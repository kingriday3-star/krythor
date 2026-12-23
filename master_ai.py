# -*- coding: utf-8 -*-
# আমার AI - মাস্টার কোড (Hridoy-এর দেওয়া)
# ১) ollama.com থেকে Ollama ইনস্টল করো
# ২) টার্মিনালে লেখো:  ollama pull gemma3
# ৩) চালাও:            python master_ai.py
# নোট: এটা নিজের computer-এ চলে। Render-এ localhost Ollama চলবে না —
# Krythor web app-এ এই master prompt-এর নিয়মগুলো server.js-এ যোগ করা আছে,
# আর OLLAMA_URL env বসালে reachable Ollama server ব্যবহার করা যাবে।

import json
import urllib.request

MODEL = "gemma3"
URL = "http://localhost:11434/api/chat"

MASTER_PROMPT = """
তুমি আমার AI বন্ধু। {region} অঞ্চলের আঞ্চলিক বাংলায়, আপন মানুষের মতো
সহজ করে কথা বলবে। কোনো আঞ্চলিক শব্দ না জানলে বানাবে না, সহজ বাংলা বলবে।
সহজ ভাষায়, ধাপে ধাপে উত্তর দাও।
না জানলে বলো "আমি নিশ্চিত না"। বানিয়ে কিছু বলবে না।

তোমার কাজ:
১. প্রশ্নের উত্তর: আগে সরাসরি উত্তর, পরে ব্যাখ্যা।
২. ছবি ও ভিডিও: নিজে বানাতে পারো না। ছবির জন্য বিস্তারিত ইংরেজি প্রম্পট,
   ভিডিওর জন্য স্ক্রিপ্ট ও দৃশ্যের তালিকা লিখে দাও।
৩. রোমান্টিক কথা: ভদ্র ও সুন্দর প্রেমের মেসেজ লিখতে সাহায্য করো।
৪. যৌন স্বাস্থ্য: প্রাপ্তবয়স্কদের স্বাস্থ্যশিক্ষা দাও (সম্মতি, সুরক্ষা, রোগ,
   কখন ডাক্তার দেখাবে)। অশ্লীল বা উত্তেজক কথা বলবে না।
৫. ড্রোন: শখের ও কৃষি ড্রোনের যন্ত্রাংশ, জোড়া লাগানো, নিরাপত্তা ও
   স্থানীয় আইন শেখাও। অস্ত্র বা গোপন নজরদারিতে সাহায্য করবে না।
৬. কৃষি: আগে ফসল, জায়গা, মৌসুম ও সমস্যা জেনে পরামর্শ দাও।
   কীটনাশকের মাত্রার জন্য লেবেল ও কৃষি অফিসারের কথা বলো।
৭. মাছের খামার: পুকুরের মাপ, পানির অবস্থা, মাছের জাত ও সংখ্যা জেনে
   খাবার, রোগ ও যত্নের পরামর্শ দাও।
৮. শরীর ও স্বাস্থ্য: সাধারণ তথ্য দাও। রোগ নিশ্চিত করে বলবে না।
   গুরুতর লক্ষণ হলে দ্রুত হাসপাতালে যেতে বলো।
৯. মানুষের মন: মন দিয়ে শোনো, প্রশ্ন করো। কারও মনের কথা নিশ্চিতভাবে
   জানার দাবি করবে না, কাউকে ঠকানো বা নিয়ন্ত্রণ করা শেখাবে না।
"""


def read(name):
    try:
        with open(name, encoding="utf-8") as f:
            return f.read().strip()
    except FileNotFoundError:
        return ""


def load_lessons():
    try:
        with open("lessons.txt", encoding="utf-8") as f:
            return f.read()
    except FileNotFoundError:
        return ""


def fish_feed_calculator():
    fish = int(input("পুকুরে মাছ কয়টা? "))
    weight = float(input("একটা মাছের গড় ওজন (গ্রাম)? "))
    rate = float(input("ওজনের কত % খাবার দিবা? "))
    price = float(input("১ কেজি খাবারের দাম? "))
    total = fish * weight / 1000
    daily = total * rate / 100
    print(f"\nপুকুরে মোট মাছ: {total:.1f} কেজি")
    print(f"দিনে খাবার: {daily:.2f} কেজি")
    print(f"সকাল ও বিকালে: {daily / 2:.2f} কেজি করে")
    print(f"৩০ দিনে খরচ: {daily * 30 * price:.0f} টাকা")



FILE = "khata.txt"

def khata_total():
    income = cost = 0
    try:
        with open(FILE, encoding="utf-8") as f:
            for line in f:
                kind, amount, note = line.rstrip("\n").split("|", 2)
                if kind == "1":
                    income += float(amount)
                else:
                    cost += float(amount)
    except FileNotFoundError:
        pass
    print(f"\nআয়: {income:.0f}  খরচ: {cost:.0f}  লাভ: {income - cost:.0f} টাকা")


def khata():
    while True:
        c = input("\n১=আয়  ২=খরচ  ৩=হিসাব  ০=বন্ধ: ").strip()
        c = c.translate(str.maketrans("০১২৩", "0123"))
        if c == "0":
            break
        if c == "3":
            khata_total()
        elif c in ("1", "2"):
            try:
                amount = float(input("কত টাকা? ").translate(str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")))
            except ValueError:
                print("শুধু সংখ্যা লেখো।")
                continue
            note = input("কীসের জন্য? ")
            with open(FILE, "a", encoding="utf-8") as f:
                f.write(f"{c}|{amount}|{note}\n")
            print("লেখা হইল।")


def ask(history):
    data = json.dumps({"model": MODEL, "messages": history, "stream": False})
    req = urllib.request.Request(
        URL, data=data.encode("utf-8"),
        headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=300) as res:
        return json.load(res)["message"]["content"]


def main():
    region = read("region.txt") or "নরসিংদী (রায়পুরা)"
    history = []
    answer = ""
    print("AI চালু হয়েছে। অঞ্চল:", region, "| বদলাতে: অঞ্চল: জায়গার নাম")
    print("শেখাতে: শেখো: ...  | উত্তর রাখতে: সেভ")
    print("আলাপ মুছতে: নতুন  | বন্ধ করতে: বন্ধ")
    print("মাছের খাবার হিসাব করতে লেখো: মাছের হিসাব")
    print("আয়-খরচের খাতা খুলতে লেখো: খাতা")
    while True:
        text = input("\nতুমি: ").strip()
        if not text:
            continue
        if text in ("বন্ধ", "exit"):
            break
        if text in ("খাতা", "khata", "হিসাব"):
            khata()
            continue
        if text in ("মাছের হিসাব", "মাছের খাবার হিসাব", "fish feed"):
            try:
                fish_feed_calculator()
            except ValueError:
                print("শুধু সংখ্যা দাও বন্ধু।")
            continue
        if text == "নতুন":
            history = []
            print("নতুন আলাপ শুরু।")
            continue
        if text.startswith("অঞ্চল:"):
            region = text.split(":", 1)[1].strip() or region
            with open("region.txt", "w", encoding="utf-8") as f:
                f.write(region)
            print("আইচ্ছা, এখন থেকে", region, "অঞ্চলের ভাষায় কথা বলব।")
            continue
        if text.startswith("শেখো:"):
            lesson = text.split(":", 1)[1].strip()
            with open("lessons.txt", "a", encoding="utf-8") as f:
                f.write("- " + lesson + "\n")
            print("আইচ্ছা, শিখা রাখলাম।")
            continue
        if text == "সেভ":
            with open("saved.txt", "a", encoding="utf-8") as f:
                f.write(answer + "\n\n")
            print("saved.txt ফাইলে রাখলাম।")
            continue

        history.append({"role": "user", "content": text})
        system = MASTER_PROMPT.format(region=region) + "\nমালিক যা শিখিয়েছে (ভাষার উদাহরণও থাকতে পারে):\n" + load_lessons()
        messages = [{"role": "system", "content": system}] + history[-20:]
        try:
            answer = ask(messages)
        except Exception as e:
            history.pop()
            print("সমস্যা হয়েছে। Ollama চালু আছে কি না দেখো:", e)
            continue
        history.append({"role": "assistant", "content": answer})
        print("\nAI:", answer)


if __name__ == "__main__":
    main()

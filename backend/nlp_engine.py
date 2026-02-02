import spacy

class NLPEngine:
    def __init__(self, model="it_core_news_sm"):
        print(f"Loading spaCy model: {model}...")
        try:
            self.nlp = spacy.load(model)
        except OSError:
            print(f"Model {model} not found. downloading...")
            from spacy.cli import download
            download(model)
            self.nlp = spacy.load(model)
        print("Model loaded.")

    def extract_characters(self, text):
        """
        Extracts characters (PER entities) and attempts to identify roles.
        Returns a list of dicts: {'name': str, 'role': str}
        """
        doc = self.nlp(text)
        characters = {}

        # 1. basic NER extraction
        for ent in doc.ents:
            if ent.label_ == "PER":
                name = ent.text.strip()
                # Enhanced setup: Filter out obvious noise
                # 1. Check length
                if len(name) < 3 or len(name) > 50:
                    continue
                
                # 2. Check if it's likely a common word (capitalized by mistake or start of sentence)
                # If the entity is a single word and exists in the stop list or is a common verb/noun
                lower_name = name.lower()
                if self.nlp.vocab[lower_name].is_stop:
                    continue
                
                # 3. Must contain at least one alpha character
                if not any(c.isalpha() for c in name):
                    continue

                if name not in characters:
                    characters[name] = {"count": 1, "context": []}
                else:
                    characters[name]["count"] += 1

                # Save sentence context for role inference (limit to first 3 occurrences)
                if len(characters[name]["context"]) < 3:
                     characters[name]["context"].append(ent.sent.text.strip())

        # 2. Simple Role Guessing (very naive, just looking at context)
        # In a real local algo, we might use dependency parsing (e.g. "Simona è la scrittrice")
        results = []
        for name, data in characters.items():
            role = "Unknown"
            # Naive heuristic: look for role-like words near key verbs in context
            # unique context string
            full_context = " ".join(data["context"])
            
            # This is where the "Refinement" AI will shine. 
            # Local algo just outputs the name and maybe a placeholder based on frequency.
            if data["count"] > 10:
                role = "Main Character?"
            elif data["count"] > 3:
                role = "Secondary Character?"
            else:
                role = "Minor Character?"

            results.append({"name": name, "role": role, "context": full_context})

        return results

nlp_engine = NLPEngine()

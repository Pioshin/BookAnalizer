import requests
import json

class OllamaClient:
    def __init__(self, model="gpt-oss:latest", base_url="http://localhost:11434"):
        self.model = model
        self.base_url = base_url
        self.api_generate = f"{base_url}/api/generate"

    def refine_characters(self, char_list):
        """
        Sends the list of characters and their context to Ollama to refine roles and finding duplicates.
        """
        # Prepare the prompt
        prompt = f"""
        You are a literary editor expert in Italian literature.
        I have a raw list of potential characters extracted from a text. Some are real characters, others are noise (ordinary words, places, errors).
        
        INPUT DATA (JSON):
        {json.dumps(char_list, indent=2)}

        YOUR TASKS:
        1. CLEANUP: Identifying true characters. Remove any entry that is NOT a person (e.g. "Il", "Quello", places, verbs).
        2. MERGE: Combine duplicates (e.g. "Renzo" and "Lorenzo Tramaglino" -> "Lorenzo Tramaglino").
        3. ROLES: Look at the "context" sentences provided. Infer the specific role/job/relationship. If unknown, guess based on context or use "Unknown".
        
        OUTPUT FORMAT:
        Return ONLY a raw JSON list of objects. No markdown, no explanations.
        Example: [ {{"name": "Renzo Tramaglino", "role": "Promesso Sposo"}}, ... ]
        """
        
        print(f"DEBUG: Sending prompt to Ollama:\n{prompt[:500]}...\n(truncated)")

        payload = {
            "model": self.model,
            "prompt": prompt,
            "stream": False,
             "options": {
                "temperature": 0.1
            }
        }

        try:
            print(f"DEBUG: Sending request to Ollama ({self.model})...")
            response = requests.post(self.api_generate, json=payload, timeout=120) 
            response.raise_for_status()
            result = response.json()
            response_text = result.get("response", "")
            
            print(f"DEBUG: Raw response from Ollama:\n{response_text}")

            # success! ensure it is json
            # cleans up markdown code blocks if model is chatty
            clean_text = response_text.replace("```json", "").replace("```", "").strip()
            
            return json.loads(clean_text)

        except requests.exceptions.RequestException as e:
            print(f"Ollama connection error: {e}")
            return {"error": "Could not connect to Ollama. Is it running?", "raw_error": str(e)}
        except json.JSONDecodeError as e:
            print(f"Ollama returned invalid JSON: {response_text}")
            return {"error": "AI returned invalid format", "raw_response": response_text}

ollama_client = OllamaClient()

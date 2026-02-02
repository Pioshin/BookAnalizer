import requests
import json

class OllamaClient:
    def __init__(self, model="gpt-oss:latest", base_url="http://127.0.0.1:11434"):
        self.model = model
        self.base_url = base_url
        self.api_generate = f"{base_url}/api/generate"

    def refine_characters(self, char_list):
        """
        Sends the list of characters to Ollama in batches to avoid timeouts.
        """
        batch_size = 6
        refined_results = []
        
        # Split into batches
        for i in range(0, len(char_list), batch_size):
            batch = char_list[i : i + batch_size]
            print(f"DEBUG: Processing batch {i//batch_size + 1}/{(len(char_list)-1)//batch_size + 1} ({len(batch)} items)...")
            
            # Prepare the prompt for this batch
            prompt = f"""
            You are a literary editor expert in Italian literature.
            I have a raw list of potential characters extracted from a text.
            
            INPUT DATA (JSON):
            {json.dumps(batch, indent=2)}

            YOUR TASKS:
            1. CLEANUP: Identifying true characters. Remove non-persons.
            2. MERGE: Combine duplicates in this list.
            3. ROLES: Infer role from context.
            
            OUTPUT FORMAT:
            Return ONLY a raw JSON list of objects. No markdown.
            Example: [ {{"name": "Renzo", "role": "Sposo"}} ]
            """
            
            payload = {
                "model": self.model,
                "prompt": prompt,
                "stream": False,
                 "options": {
                    "temperature": 0.1,
                    "num_ctx": 4096 # Ensure context window is large enough
                }
            }

            try:
                response = requests.post(self.api_generate, json=payload, timeout=180) # 3 mins per batch
                response.raise_for_status()
                result = response.json()
                response_text = result.get("response", "")
                
                clean_text = response_text.replace("```json", "").replace("```", "").strip()
                # Handle cases where model outputs plain text or partial json
                try:
                    batch_result = json.loads(clean_text)
                    if isinstance(batch_result, list):
                        refined_results.extend(batch_result)
                    else:
                        print(f"WARN: Batch returned non-list: {batch_result}")
                except json.JSONDecodeError:
                    print(f"ERROR: Invalid JSON from batch: {clean_text}")
                    
            except Exception as e:
                print(f"ERROR: Batch failed: {e}")
                # On failure, keep original items for this batch to avoid data loss
                refined_results.extend(batch)
        
        print(f"DEBUG: Final Refined List ({len(refined_results)} items): {[r.get('name') for r in refined_results]}")
        return refined_results


ollama_client = OllamaClient()

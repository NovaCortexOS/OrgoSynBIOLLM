/**
 * BioLLM Tokenizer
 * 
 * Character-level tokenizer for dialogic training.
 * Converts text ↔ Float32Array for BioNeuron processing.
 */

export class CharTokenizer {
  private charToId: Map<string, number> = new Map();
  private idToChar: Map<number, string> = new Map();
  private vocabSize: number = 0;
  
  private static SPECIAL_TOKENS = {
    PAD: 0,
    UNK: 1,
    BOS: 2,  // Begin of sequence
    EOS: 3,  // End of sequence
    SEP: 4,  // Separator between turns
  };
  
  constructor() {
    this.initializeVocab();
  }
  
  private initializeVocab(): void {
    // Add special tokens first
    this.addToken('[PAD]', CharTokenizer.SPECIAL_TOKENS.PAD);
    this.addToken('[UNK]', CharTokenizer.SPECIAL_TOKENS.UNK);
    this.addToken('[BOS]', CharTokenizer.SPECIAL_TOKENS.BOS);
    this.addToken('[EOS]', CharTokenizer.SPECIAL_TOKENS.EOS);
    this.addToken('[SEP]', CharTokenizer.SPECIAL_TOKENS.SEP);
    
    // Add printable ASCII characters (32-126)
    for (let i = 32; i <= 126; i++) {
      this.addToken(String.fromCharCode(i), this.vocabSize);
    }
    
    // Add common unicode chars (using character codes to avoid encoding issues)
    const extraCharCodes = [
      191, 161, // inverted ? and !
      224, 225, 226, 227, 228, 229, 230, 231, // à á â ã ä å æ ç
      232, 233, 234, 235, 236, 237, 238, 239, // è é ê ë ì í î ï
      241, 242, 243, 244, 245, 246, // ñ ò ó ô õ ö
      249, 250, 251, 252, 253, 255, // ù ú û ü ý ÿ
      8212, 8211, // em dash and en dash
      8216, 8217, 8220, 8221, // curly quotes
      8230, 8226, // ellipsis and bullet
      8594, 8592, 8593, 8595, // arrows
    ];
    for (const code of extraCharCodes) {
      const char = String.fromCharCode(code);
      if (!this.charToId.has(char)) {
        this.addToken(char, this.vocabSize);
      }
    }
  }
  
  private addToken(char: string, id: number): void {
    this.charToId.set(char, id);
    this.idToChar.set(id, char);
    if (id >= this.vocabSize) {
      this.vocabSize = id + 1;
    }
  }
  
  public getVocabSize(): number {
    return this.vocabSize;
  }
  
  /**
   * Encode text to token IDs
   */
  public encode(text: string): number[] {
    const tokens: number[] = [CharTokenizer.SPECIAL_TOKENS.BOS];
    
    for (const char of text) {
      const id = this.charToId.get(char);
      tokens.push(id !== undefined ? id : CharTokenizer.SPECIAL_TOKENS.UNK);
    }
    
    tokens.push(CharTokenizer.SPECIAL_TOKENS.EOS);
    return tokens;
  }
  
  /**
   * Decode token IDs to text
   */
  public decode(tokens: number[]): string {
    let text = '';
    
    for (const id of tokens) {
      // Skip special tokens in output
      if (id === CharTokenizer.SPECIAL_TOKENS.PAD ||
          id === CharTokenizer.SPECIAL_TOKENS.BOS ||
          id === CharTokenizer.SPECIAL_TOKENS.EOS ||
          id === CharTokenizer.SPECIAL_TOKENS.SEP) {
        continue;
      }
      
      const char = this.idToChar.get(id);
      text += char || '?';
    }
    
    return text;
  }
  
  /**
   * Convert tokens to Float32Array for BioNeuron input
   * Uses simple one-hot-ish encoding (normalized IDs)
   */
  public toFloat32Array(tokens: number[], maxLen: number = 128): Float32Array {
    const arr = new Float32Array(maxLen);
    
    for (let i = 0; i < Math.min(tokens.length, maxLen); i++) {
      // Normalize to 0-1 range
      arr[i] = tokens[i] / this.vocabSize;
    }
    
    return arr;
  }
  
  /**
   * Convert Float32Array output back to tokens
   */
  public fromFloat32Array(arr: Float32Array): number[] {
    const tokens: number[] = [];
    
    for (let i = 0; i < arr.length; i++) {
      // Skip padding (zeros)
      if (arr[i] < 0.01) continue;
      
      // Denormalize and round to nearest token
      const id = Math.round(arr[i] * this.vocabSize);
      if (id > 0 && id < this.vocabSize) {
        tokens.push(id);
      }
    }
    
    return tokens;
  }
  
  /**
   * Encode a dialogue turn pair for training
   * Format: [BOS] prompt [SEP] response [EOS]
   */
  public encodeDialoguePair(prompt: string, response: string): number[] {
    const tokens: number[] = [CharTokenizer.SPECIAL_TOKENS.BOS];
    
    // Encode prompt
    for (const char of prompt) {
      const id = this.charToId.get(char);
      tokens.push(id !== undefined ? id : CharTokenizer.SPECIAL_TOKENS.UNK);
    }
    
    // Separator
    tokens.push(CharTokenizer.SPECIAL_TOKENS.SEP);
    
    // Encode response
    for (const char of response) {
      const id = this.charToId.get(char);
      tokens.push(id !== undefined ? id : CharTokenizer.SPECIAL_TOKENS.UNK);
    }
    
    tokens.push(CharTokenizer.SPECIAL_TOKENS.EOS);
    return tokens;
  }
  
  /**
   * Get special token IDs
   */
  public getSpecialTokens() {
    return CharTokenizer.SPECIAL_TOKENS;
  }
}

// Singleton tokenizer
export const tokenizer = new CharTokenizer();

declare module 'cubejs' {
  class Cube {
    constructor();
    move(algorithm: string): void;
    solve(): string;
    randomize(): void;
    static initSolver(): void;
    static random(): Cube;
    static fromString(str: string): Cube;
    asString(): string;
    identity(): void;
    isSolved(): boolean;
  }
  export = Cube;
}

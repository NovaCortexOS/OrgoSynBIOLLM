/**
 * Sample training corpus for initial testing.
 * Mix of neural network, trading, and general concepts.
 */

import { QAPair } from './corpus-seeder';

export const SAMPLE_CORPUS: QAPair[] = [
  {
    query: "What is backpropagation?",
    response: "Backpropagation is an algorithm for training neural networks by computing gradients of the loss function with respect to weights, propagating errors backward through the network layers.",
    quality: 0.9,
    category: "neural_networks"
  },
  {
    query: "How do transformers work?",
    response: "Transformers use self-attention mechanisms to process sequences in parallel, computing attention weights between all positions to capture long-range dependencies without recurrence.",
    quality: 0.85,
    category: "neural_networks"
  },
  {
    query: "What is gradient descent?",
    response: "Gradient descent is an optimization algorithm that iteratively adjusts parameters in the direction of steepest descent of the loss function to find local minima.",
    quality: 0.9,
    category: "optimization"
  },
  {
    query: "What is a moving average?",
    response: "A moving average smooths price data by calculating the average price over a specified period, helping identify trends by filtering out short-term fluctuations.",
    quality: 0.85,
    category: "trading"
  },
  {
    query: "Explain support and resistance levels",
    response: "Support levels are price points where buying pressure exceeds selling pressure, preventing further decline. Resistance levels are where selling pressure exceeds buying, capping price rises.",
    quality: 0.8,
    category: "trading"
  },
  {
    query: "What is attention in neural networks?",
    response: "Attention is a mechanism that allows models to focus on relevant parts of the input when producing output, computing weighted combinations based on query-key similarity.",
    quality: 0.9,
    category: "neural_networks"
  },
  {
    query: "How does LSTM work?",
    response: "LSTM (Long Short-Term Memory) uses gates (input, forget, output) to control information flow, allowing the network to learn long-range dependencies by selectively remembering or forgetting information.",
    quality: 0.85,
    category: "neural_networks"
  },
  {
    query: "What is momentum in trading?",
    response: "Momentum measures the rate of price change over time. Strong momentum indicates trend continuation, while weakening momentum may signal potential reversals.",
    quality: 0.8,
    category: "trading"
  },
  {
    query: "Explain the concept of entropy",
    response: "Entropy measures disorder or uncertainty in a system. In information theory, it quantifies the average information content of messages. In thermodynamics, it measures energy dispersal.",
    quality: 0.9,
    category: "science"
  },
  {
    query: "What is regularization?",
    response: "Regularization prevents overfitting by adding penalty terms to the loss function. L1 regularization promotes sparsity, while L2 regularization penalizes large weights.",
    quality: 0.85,
    category: "optimization"
  },
  {
    query: "How does convolution work in neural networks?",
    response: "Convolution applies learnable filters across input data, detecting local patterns. The filter slides across the input, computing dot products to produce feature maps that capture spatial hierarchies.",
    quality: 0.9,
    category: "neural_networks"
  },
  {
    query: "What is volatility in markets?",
    response: "Volatility measures price variation over time. High volatility indicates large price swings and higher risk, while low volatility suggests stable, predictable prices.",
    quality: 0.8,
    category: "trading"
  },
  {
    query: "Explain batch normalization",
    response: "Batch normalization normalizes layer inputs across mini-batches, reducing internal covariate shift. It stabilizes training, allows higher learning rates, and acts as a regularizer.",
    quality: 0.85,
    category: "neural_networks"
  },
  {
    query: "What is semantic similarity?",
    response: "Semantic similarity measures how alike two pieces of text are in meaning, not just surface form. Modern approaches use embedding vectors where similar meanings map to nearby points.",
    quality: 0.9,
    category: "nlp"
  },
  {
    query: "How do embedding vectors work?",
    response: "Embedding vectors map discrete tokens to continuous vector spaces where semantic relationships are preserved geometrically. Similar concepts cluster together, enabling mathematical operations on meaning.",
    quality: 0.9,
    category: "nlp"
  },
  {
    query: "What is the vanishing gradient problem?",
    response: "Vanishing gradients occur when gradients become exponentially small during backpropagation through many layers, preventing early layers from learning. Solutions include residual connections and careful initialization.",
    quality: 0.85,
    category: "neural_networks"
  },
  {
    query: "Explain the concept of topology",
    response: "Topology studies properties preserved under continuous deformation. In neural networks, topology refers to the structure of connections between neurons and how information flows through the network.",
    quality: 0.8,
    category: "science"
  },
  {
    query: "What is a geodesic?",
    response: "A geodesic is the shortest path between two points in curved space. In general relativity, objects in free fall follow geodesics through spacetime curved by mass and energy.",
    quality: 0.9,
    category: "science"
  },
  {
    query: "How does dropout work?",
    response: "Dropout randomly deactivates neurons during training, forcing the network to learn redundant representations. This prevents co-adaptation and acts as an ensemble of subnetworks.",
    quality: 0.85,
    category: "neural_networks"
  },
  {
    query: "What is the Hebbian learning rule?",
    response: "Hebbian learning states that neurons that fire together wire together. Connection strength increases when pre and post synaptic neurons are both active, forming the basis of associative memory.",
    quality: 0.9,
    category: "neural_networks"
  },
  {
    query: "Explain the concept of mass in physics",
    response: "Mass is a measure of an object's resistance to acceleration and its gravitational attraction. In general relativity, mass curves spacetime, and this curvature is what we experience as gravity.",
    quality: 0.9,
    category: "science"
  },
  {
    query: "What is self-attention?",
    response: "Self-attention computes attention weights between all positions in a sequence, allowing each position to attend to all others. This captures dependencies regardless of distance without recurrence.",
    quality: 0.9,
    category: "neural_networks"
  },
  {
    query: "How do autoencoders work?",
    response: "Autoencoders compress input into a latent representation then reconstruct it. The bottleneck forces learning of essential features. Variational autoencoders add probabilistic structure for generation.",
    quality: 0.85,
    category: "neural_networks"
  },
  {
    query: "What is mean reversion in trading?",
    response: "Mean reversion assumes prices tend to return to their historical average. Extreme deviations are expected to correct, forming the basis of contrarian strategies.",
    quality: 0.8,
    category: "trading"
  },
  {
    query: "Explain the softmax function",
    response: "Softmax converts a vector of real numbers into a probability distribution. Each output is positive and they sum to one, making it suitable for multi-class classification output layers.",
    quality: 0.85,
    category: "neural_networks"
  }
];

export const QUERY_VARIATIONS: string[] = [
  "What is backpropagation?",
  "How do neural networks learn?",
  "Explain gradient descent",
  "What are transformers?",
  "How does attention work?",
  "What is semantic similarity?",
  "Explain embedding vectors",
  "What is topology?",
  "How does gravity work?",
  "What is entropy?"
];
